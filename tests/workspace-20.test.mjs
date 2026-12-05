import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {attachmentKind,attachmentRoute,validTransferMeta,ACK_BYTES,WINDOW_BYTES} from '../shared/transfer-policy.ts';
import {requestApproval,approveTransfer,canNegotiate,claimStoredTransfer,finishStoredTransfer,cancelTransfer} from '../worker/transfer-approval.ts';
import {imageHostConfig,rasterMime,privateDeliveryUrl,uploadPrivateImage} from '../worker/image-host.ts';
const A='person_1',B='person_2',now=100000;
const meta={id:'12345678-1234-1234-1234-123456789abc',name:'photo.png',mime:'image/png',size:40,mode:'stored'};
function database(){
 const raw=new DatabaseSync(':memory:');raw.exec(readFileSync(new URL('../migrations/0004_transfer_approval.sql',import.meta.url),'utf8'));
 const db={prepare(sql){return {bind(...args){return {run(){return {meta:{changes:Number(raw.prepare(sql).run(...args).changes)}};},first(){return raw.prepare(sql).get(...args)||null;}};}};}};
 return {db,raw};
}
test('all video sizes use direct transfer; small images and documents use stored',()=>{
 assert.equal(attachmentRoute('video/mp4','tiny.mp4',1),'direct');assert.equal(attachmentRoute('','tiny.mov',1),'direct');assert.equal(attachmentRoute('image/png','photo.png',40),'stored');assert.equal(attachmentRoute('application/pdf','file.pdf',1),'stored');assert.equal(attachmentRoute('application/pdf','file.pdf',6000000),'direct');
 assert.equal(validTransferMeta({...meta,name:'video.mp4',mime:'video/mp4'}),false);assert.ok(ACK_BYTES<WINDOW_BYTES);
});
test('stored upload requires partner approval, matching metadata and a single use',async()=>{
 const {db,raw}=database();
 try{
  assert.equal(await claimStoredTransfer(db,A,meta.id,meta.name,meta.mime,meta.size,now),false);
  assert.equal(await requestApproval(db,A,meta,now),true);
  assert.equal(await requestApproval(db,A,meta,now),false);
  assert.equal(await approveTransfer(db,A,meta,now),false);
  assert.equal(await approveTransfer(db,B,{...meta,size:41},now),false);
  assert.equal(await approveTransfer(db,B,meta,now),true);
  assert.equal(await claimStoredTransfer(db,B,meta.id,meta.name,meta.mime,meta.size,now),false);
  assert.equal(await claimStoredTransfer(db,A,meta.id,meta.name,meta.mime,41,now),false);
  assert.equal(await claimStoredTransfer(db,A,meta.id,meta.name,meta.mime,meta.size,now),true);
  assert.equal(await claimStoredTransfer(db,A,meta.id,meta.name,meta.mime,meta.size,now),false);
  await finishStoredTransfer(db,meta.id,true);
  assert.equal(await claimStoredTransfer(db,A,meta.id,meta.name,meta.mime,meta.size,now),false);
 }finally{raw.close();}
});
test('direct negotiation enforces role, consent, expiry and cancellation',async()=>{
 const {db,raw}=database();const m={...meta,mode:'direct'};
 try{
  await requestApproval(db,A,m,now);assert.equal(await canNegotiate(db,A,m,'offer',now),false);
  assert.equal(await approveTransfer(db,B,m,now),true);
  assert.equal(await canNegotiate(db,A,m,'offer',now),true);assert.equal(await canNegotiate(db,B,m,'offer',now),false);
  assert.equal(await canNegotiate(db,B,m,'answer',now),true);assert.equal(await canNegotiate(db,A,m,'answer',now),false);
  assert.equal(await canNegotiate(db,A,m,'offer',now+600001),false);
  await cancelTransfer(db,m.id);assert.equal(await canNegotiate(db,A,m,'offer',now),false);
 }finally{raw.close();}
});
test('expired request cannot be accepted',async()=>{const {db,raw}=database();try{await requestApproval(db,A,meta,now);assert.equal(await approveTransfer(db,B,meta,now+180001),false);}finally{raw.close();}});
test('image host config fails closed; raster signatures exclude SVG',()=>{
 assert.equal(imageHostConfig({}),null);assert.throws(()=>imageHostConfig({SYNAX_IMAGE_CLOUD_NAME:'test'}));
 assert.equal(rasterMime(Uint8Array.from([137,80,78,71,13,10,26,10])),'image/png');
 assert.equal(rasterMime(new TextEncoder().encode('<svg/>')),null);
 assert.equal(rasterMime(Uint8Array.from([255,216,255])),'image/jpeg');
});
test('authenticated image upload and signed delivery URL using mocked external API',async()=>{
 const cfg=imageHostConfig({SYNAX_IMAGE_CLOUD_NAME:'example',SYNAX_IMAGE_API_KEY:'123',SYNAX_IMAGE_API_SECRET:'test-secret'});
 const publicId='synax_'+meta.id.replaceAll('-','');const old=globalThis.fetch;
 try{
 globalThis.fetch=async(url,init)=>{assert.equal(url,'https://api.cloudinary.com/v1_1/example/image/upload');assert.equal(init.body.get('type'),'authenticated');assert.equal(init.body.get('overwrite'),'false');assert.equal(init.body.get('api_key'),'123');assert.match(init.body.get('signature'),/^[a-f0-9]{40}$/);assert.equal(init.body.get('api_secret'),null);return Response.json({public_id:publicId,type:'authenticated',resource_type:'image',format:'png'});};
 const result=await uploadPrivateImage(cfg,meta.id,Uint8Array.from([137,80,78,71,13,10,26,10]),'image/png');
 assert.equal(result.publicId,publicId);assert.match(await privateDeliveryUrl(cfg,publicId,'png'),/^https:\/\/res\.cloudinary\.com\/example\/image\/authenticated\/s--[A-Za-z0-9_-]{8}--\/synax_[a-f0-9]+\.png$/);
 await assert.rejects(()=>privateDeliveryUrl(cfg,'../unsafe','png'));
 }finally{globalThis.fetch=old;}
});
test('chess keeps board mounted and animates confirmed moves, with realtime fallback',()=>{
 const tools=readFileSync(new URL('../src/components/WorkspaceTools.tsx',import.meta.url),'utf8');
 const board=readFileSync(new URL('../src/components/WorkspaceBoards.tsx',import.meta.url),'utf8');
 assert.doesNotMatch(tools,/<ChessBoard key=\{display.fen\}/);assert.match(tools,/workspace:game_changed/);assert.match(board,/useLayoutEffect/);assert.match(board,/translate3d/);assert.match(board,/prefers-reduced-motion/);
});
