import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {imageKitConfig,uploadImageKit,signedImageKitUrl,fetchImageKit} from '../worker/imagekit.ts';
import {attachmentRoute,IMAGE_UPLOAD_LIMIT} from '../shared/transfer-policy.ts';
import {schemaStatements,requiredTables} from '../worker/ensure-schema.ts';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const cfg=imageKitConfig({IMAGEKIT_PRIVATE_KEY:'private_test',IMAGEKIT_URL_ENDPOINT:'https://ik.imagekit.io/example/'});
const id='12345678-1234-1234-1234-123456789abc',path='/synax/synax_'+id.replaceAll('-','')+'.png';
const png=Uint8Array.from([137,80,78,71,13,10,26,10]);
test('all images stay on hosted route and all selected non-images use direct transfer',()=>{
 for(const n of [1,5*1024*1024+1,IMAGE_UPLOAD_LIMIT,IMAGE_UPLOAD_LIMIT+1]){
  assert.equal(attachmentRoute('image/png','a.png',n),'stored');
  for(const [mime,name] of [['video/mp4','a.mp4'],['application/pdf','a.pdf'],['audio/mpeg','a.mp3'],['','a.zip']])assert.equal(attachmentRoute(mime,name,n),'direct');
 }
 assert.equal(attachmentRoute('','a.jpg',1),'stored');
});
test('ImageKit configuration rejects invalid or foreign endpoints',()=>{
 assert.throws(()=>imageKitConfig({}),e=>e.code==='IK_KEY_MISSING');
 assert.throws(()=>imageKitConfig({IMAGEKIT_PUBLIC_KEY:'public_test'}));
 for(const u of ['http://ik.imagekit.io/example','https://attacker.example/example','https://ik.imagekit.io/example?bad=1','https://ik.imagekit.io/example/../other'])assert.throws(()=>imageKitConfig({IMAGEKIT_PRIVATE_KEY:'private_test',IMAGEKIT_URL_ENDPOINT:u}));
 assert.equal(cfg.endpoint,'https://ik.imagekit.io/example');
});
test('signed delivery uses official path-plus-expiry HMAC and rejects traversal',async()=>{
 const now=1700000000000,expiry=1700000300;
 const signature=createHmac('sha1',cfg.secret).update(path.slice(1)+expiry).digest('hex');
 assert.equal(await signedImageKitUrl(cfg,path,now),cfg.endpoint+path+'?ik-t='+expiry+'&ik-s='+signature);
 await assert.rejects(()=>signedImageKitUrl(cfg,'/synax/../private.png'));
});
test('server-only private upload validates response and refuses public or invalid assets',async()=>{
 const old=globalThis.fetch;let privateFlag=true;
 try{
 globalThis.fetch=async(url,init)=>{
  assert.equal(url,'https://upload.imagekit.io/api/v1/files/upload');assert.equal(init.headers.Authorization,'Basic '+btoa(cfg.secret+':'));
  assert.equal(init.body.get('isPrivateFile'),'true');assert.equal(init.body.get('folder'),'/synax');assert.equal(init.body.get('overwriteFile'),'false');assert.equal(init.body.get('responseFields'),'isPrivateFile');
  assert.equal(init.body.get('fileName'),path.split('/').pop());assert.equal(init.body.get('privateKey'),null);
  return Response.json({fileId:'123456789abc',filePath:path,fileType:'image',isPrivateFile:privateFlag});
 };
 assert.deepEqual(await uploadImageKit(cfg,id,png,'image/png'),{fileId:'123456789abc',path,mime:'image/png'});
 privateFlag=false;await assert.rejects(()=>uploadImageKit(cfg,id,png,'image/png'));
 await assert.rejects(()=>uploadImageKit(cfg,id,new TextEncoder().encode('<svg/>'),'image/png'));
 }finally{globalThis.fetch=old;}
});
test('delivery accepts raster content, not HTML, and rejects excessive response size',async()=>{
 const old=globalThis.fetch;try{
 globalThis.fetch=async url=>{assert.match(url,/^https:\/\/ik\.imagekit\.io\/example\/synax\//);return new Response(png);};
 assert.equal((await fetchImageKit(cfg,path)).mime,'image/png');
 globalThis.fetch=async()=>new Response('<script>');await assert.rejects(()=>fetchImageKit(cfg,path));
 globalThis.fetch=async()=>new Response(png,{headers:{'content-length':String(IMAGE_UPLOAD_LIMIT+1)}});await assert.rejects(()=>fetchImageKit(cfg,path));
 }finally{globalThis.fetch=old;}
});
test('persistent hosted-image reference schema is idempotent and has no expiry',()=>{
 const db=new DatabaseSync(':memory:');try{
 const sql=schemaStatements.find(s=>s.startsWith('CREATE TABLE IF NOT EXISTS synax_hosted_images'));assert.ok(requiredTables.includes('synax_hosted_images'));
 db.exec(sql);db.prepare('INSERT INTO synax_hosted_images VALUES(?,?,?,?,?,?)').run(id,'123456789abc',path,'image/png',8,1);db.exec(sql);
 assert.equal(db.prepare('SELECT path FROM synax_hosted_images WHERE id=?').get(id).path,path);
 }finally{db.close();}
});
test('composer and authenticated upload route use the new automatic routing',()=>{
 const composer=read('src/components/MessageComposer.tsx');assert.match(composer,/attachmentRoute\(file.type,file.name,file.size\)==='direct'/);assert.doesNotMatch(composer,/onApproveAttachment/);assert.match(composer,/await onUpload\(file/);
 const server=read('server.cloudflare.ts');const upload=server.slice(server.indexOf("app.post('/api/upload'"),server.indexOf('  app.use(express.json())',server.indexOf("app.post('/api/upload'")));
 assert.match(upload,/requireUserAuth/);assert.match(upload,/uploadImageKit/);assert.match(upload,/INSERT INTO synax_hosted_images/);assert.match(upload,/!raster && !voiceNote/);assert.doesNotMatch(upload,/claimStoredTransfer/);
 const delivery=server.slice(server.indexOf("app.get('/api/media/:id'"),server.indexOf('// ADMIN PANEL CONTROLS API',server.indexOf("app.get('/api/media/:id'")));
 assert.ok(delivery.indexOf('getSessionFromSupabase')<delivery.indexOf('fetchImageKit'));assert.match(delivery,/private, no-store/);assert.match(delivery,/SYNAX_MEDIA/);
});

test('upload diagnostics distinguish rejection, transport and privacy failure without leaking upstream content',async()=>{
 const old=globalThis.fetch;try{
 for(const status of [400,401,403,413,429,500]){
  globalThis.fetch=async()=>new Response('sensitive upstream text',{status});
  await assert.rejects(()=>uploadImageKit(cfg,id,png,'image/png'),e=>e.code==='IK_HTTP_'+status&&!e.message.includes('sensitive upstream text')&&!e.message.includes(cfg.secret));
 }
 globalThis.fetch=async()=>{throw new Error('sensitive upstream text');};
 await assert.rejects(()=>uploadImageKit(cfg,id,png,'image/png'),e=>e.code==='IK_NETWORK_OTHER'&&!e.message.includes('sensitive upstream text'));
 globalThis.fetch=async()=>Response.json({fileId:'123456789abc',filePath:path,fileType:'image',isPrivateFile:false});
 await assert.rejects(()=>uploadImageKit(cfg,id,png,'image/png'),e=>e.code==='IK_PRIVATE_CONFIRM');
 }finally{globalThis.fetch=old;}
});

 test('configuration errors identify the failing binding without exposing key values',()=>{
  const endpoint='https://ik.imagekit.io/dkwqndemi';
  const secret='private_fake+/==';
  const cases=[
   [{IMAGEKIT_URL_ENDPOINT:endpoint},'IK_KEY_MISSING'],
   [{IMAGEKIT_PRIVATE_KEY:'public_example',IMAGEKIT_URL_ENDPOINT:endpoint},'IK_KEY_PUBLIC'],
   [{IMAGEKIT_PRIVATE_KEY:'private_fake:secret',IMAGEKIT_URL_ENDPOINT:endpoint},'IK_KEY_FORMAT'],
   [{IMAGEKIT_PRIVATE_KEY:'private_fake\nsecret',IMAGEKIT_URL_ENDPOINT:endpoint},'IK_KEY_FORMAT'],
   [{IMAGEKIT_PRIVATE_KEY:secret},'IK_ENDPOINT_MISSING'],
   [{IMAGEKIT_PRIVATE_KEY:secret,IMAGEKIT_URL_ENDPOINT:'https://example.com/foo'},'IK_ENDPOINT_FORMAT']
  ];
  for(const [env,code] of cases)assert.throws(()=>imageKitConfig(env),e=>e.code===code&&!e.message.includes(secret));
  assert.deepEqual(imageKitConfig({IMAGEKIT_PRIVATE_KEY:'  '+secret+'\n',IMAGEKIT_URL_ENDPOINT:endpoint+'/'}),{secret,endpoint});
 });
 test('deployment config preserves runtime variables and contains the supplied public endpoint',()=>{
  const config=JSON.parse(read('wrangler.jsonc'));
  assert.equal(config.keep_vars,true);
  assert.equal(config.vars.IMAGEKIT_URL_ENDPOINT,'https://ik.imagekit.io/dkwqndemi');
  assert.ok(!('IMAGEKIT_PRIVATE_KEY' in config.vars));
  assert.ok(!read('wrangler.jsonc').includes('REPLACE_WITH_D1_DATABASE_ID'));
 });

 test('ImageKit uses manual redirect rejection and an explicit abort controller',async()=>{
  const old=globalThis.fetch;let calls=0;
  try{
   globalThis.fetch=async(url,init)=>{calls++;assert.equal(init.redirect,'manual');assert.ok(init.signal instanceof AbortSignal);return new Response(null,{status:307,headers:{location:'https://example.invalid/redirect'}});};
   await assert.rejects(()=>uploadImageKit(cfg,id,png,'image/png'),e=>e.code==='IK_REDIRECT');assert.equal(calls,1);
   await assert.rejects(()=>fetchImageKit(cfg,path),e=>e.code==='IK_REDIRECT');assert.equal(calls,2);
  }finally{globalThis.fetch=old;}
 });
 test('ImageKit uses fixed safe transport diagnostics rather than exposing error details',async()=>{
  const old=globalThis.fetch;
  try{
   for(const [detail,category] of [['DNS resolve failed','DNS'],['TLS certificate failed','TLS'],['I/O objects created in a different request','CONTEXT'],['invalid multipart body','BODY'],['AbortSignal.timeout is not a function','RUNTIME']]){
    globalThis.fetch=async()=>{throw new Error(detail+' '+cfg.secret);};
    await assert.rejects(()=>uploadImageKit(cfg,id,png,'image/png'),e=>e.code==='IK_NETWORK_'+category&&!e.message.includes(cfg.secret)&&!e.message.includes(detail));
   }
   globalThis.fetch=async()=>{throw new DOMException('aborted','AbortError');};
   await assert.rejects(()=>uploadImageKit(cfg,id,png,'image/png'),e=>e.code==='IK_TIMEOUT');
  }finally{globalThis.fetch=old;}
 });
