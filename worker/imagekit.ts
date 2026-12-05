// Private ImageKit assets. The endpoint and returned paths are strictly scoped;
// signed delivery URLs are generated only by the server, never stored in messages.
import {rasterMime} from './image-host.ts';
import {IMAGE_UPLOAD_LIMIT} from '../shared/transfer-policy.ts';
export class ImageKitUploadError extends Error {
 readonly code: string;
 constructor(code: string, message: string) {super(message);this.code=code;this.name='ImageKitUploadError';}
}
const extensions:Record<string,string>={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif','image/avif':'avif'};
const validId=(id:string)=>/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id);
const safePath=(path:string)=>/^\/synax\/synax_[a-f0-9]{32}\.(jpg|png|webp|gif|avif)$/.test(path);
export function imageKitConfig(env:any){
 const secret=typeof env?.IMAGEKIT_PRIVATE_KEY==='string'?env.IMAGEKIT_PRIVATE_KEY.trim():'';
 const endpoint=typeof env?.IMAGEKIT_URL_ENDPOINT==='string'?env.IMAGEKIT_URL_ENDPOINT.trim().replace(/\/+$/,''):'';
 // Public keys are not required for server-side Basic authentication.
 // Never include credential values (or raw upstream responses) in diagnostics.
 if(!secret)throw new ImageKitUploadError('IK_KEY_MISSING','IMAGEKIT_PRIVATE_KEY is missing or empty in the deployed Worker. Add it as a Production runtime Secret.');
 if(secret.startsWith('public_'))throw new ImageKitUploadError('IK_KEY_PUBLIC','IMAGEKIT_PRIVATE_KEY contains a public key. Replace it with the private API key from ImageKit.');
 if(!/^[\x21-\x7e]+$/.test(secret)||secret.includes(':')||secret.includes('"')||secret.includes("'"))throw new ImageKitUploadError('IK_KEY_FORMAT','IMAGEKIT_PRIVATE_KEY contains invalid characters. Paste only the private key, without quotes, labels or internal spaces.');
 if(!endpoint)throw new ImageKitUploadError('IK_ENDPOINT_MISSING','IMAGEKIT_URL_ENDPOINT is missing or empty in the deployed Worker.');
 if(!/^https:\/\/ik\.imagekit\.io\/[A-Za-z0-9_-]+$/.test(endpoint))throw new ImageKitUploadError('IK_ENDPOINT_FORMAT','IMAGEKIT_URL_ENDPOINT is invalid. Use the default HTTPS ImageKit endpoint with no query or extra path.');
 return {secret,endpoint};
}
export type ImageKitConfig=NonNullable<ReturnType<typeof imageKitConfig>>;
const authorization=(cfg:ImageKitConfig)=>'Basic '+btoa(cfg.secret+':');
// Manual redirects are supported by older Workers runtimes. Never forward the
// private Authorization header to a redirect destination. Use a local timer
// rather than AbortSignal.timeout to avoid depending on that static method.
async function imageKitRequest(url:string,init:RequestInit,timeoutMs:number):Promise<Response>{
 const controller=new AbortController();
 let timedOut=false;
 const timer=setTimeout(()=>{timedOut=true;controller.abort();},timeoutMs);
 try {
   const response=await fetch(url,{...init,signal:controller.signal,redirect:'manual'});
   if(response.status>=300&&response.status<400){
     try{await response.body?.cancel();}catch{}
     throw new ImageKitUploadError('IK_REDIRECT','ImageKit returned an unexpected redirect (HTTP '+response.status+'). No credentials were forwarded.');
   }
   return response;
 } catch(error){
   if(error instanceof ImageKitUploadError)throw error;
   if(timedOut||(error instanceof Error&&['AbortError','TimeoutError'].includes(error.name)))throw new ImageKitUploadError('IK_TIMEOUT','ImageKit request timed out. Check the Media Library before retrying an upload.');
   // Classify locally; never log raw exception text or authorization headers.
   const detail=error instanceof Error?error.message:'';
   const category=/redirect/i.test(detail)?'REDIRECT':/dns|resolve|name resolution/i.test(detail)?'DNS':/tls|ssl|certificate/i.test(detail)?'TLS':/context|different request|outside.*request|I\/O objects/i.test(detail)?'CONTEXT':/formdata|multipart|body|blob/i.test(detail)?'BODY':/abortsignal|not a function|unsupported|not implemented/i.test(detail)?'RUNTIME':'OTHER';
   console.warn('SYNAX ImageKit request exception category:',category);
   throw new ImageKitUploadError('IK_NETWORK_'+category,'ImageKit request failed before an HTTP response ('+category+'). Check Worker logs.');
 } finally {clearTimeout(timer);}
}
export async function uploadImageKit(cfg:ImageKitConfig,id:string,bytes:Uint8Array,mime:string){
 if(!validId(id)||!bytes.length||bytes.length>IMAGE_UPLOAD_LIMIT||!extensions[mime]||rasterMime(bytes)!==mime)throw new ImageKitUploadError('IK_IMAGE','Unsupported image data. Try a standard JPG or PNG.');
 const name='synax_'+id.replace(/-/g,'')+'.'+extensions[mime];
 const path='/synax/'+name;
 const body=new FormData();
 body.append('file',new Blob([new Uint8Array(bytes)],{type:mime}),name);
 body.append('fileName',name);body.append('folder','/synax');body.append('isPrivateFile','true');
 body.append('useUniqueFileName','false');body.append('overwriteFile','false');body.append('responseFields','isPrivateFile');
 const response=await imageKitRequest('https://upload.imagekit.io/api/v1/files/upload',{method:'POST',headers:{Authorization:authorization(cfg)},body},85000);
 if(!response.ok) {
   const status=response.status;
   const hint=status===401?'Check that IMAGEKIT_PRIVATE_KEY contains the actual private API key.':status===403?'Check ImageKit key upload permissions and account restrictions.':status===429?'ImageKit rate limit reached. Retry later.':status===413?'Image exceeds the provider upload limit.':status===400?'ImageKit rejected the upload parameters or image data.':status>=500?'ImageKit upstream service error. Retry later.':'Check ImageKit account limits and upload settings.';
   throw new ImageKitUploadError('IK_HTTP_'+status,'ImageKit rejected upload (HTTP '+status+'). '+hint);
 }
 let result:any;
 try {result=await response.json();} catch {throw new ImageKitUploadError('IK_RESPONSE','ImageKit returned an unreadable upload response.');}
 if(!result||result.filePath!==path||typeof result.fileId!=='string'||! /^[A-Za-z0-9_-]{8,128}$/.test(result.fileId)||result.isPrivateFile!==true||result.fileType!=='image')throw new ImageKitUploadError('IK_PRIVATE_CONFIRM','ImageKit did not confirm the expected private image. Check the Media Library.');
 return {fileId:result.fileId as string,path,mime};
}
export async function signedImageKitUrl(cfg:ImageKitConfig,path:string,now=Date.now()){
 if(!safePath(path))throw new Error('Invalid ImageKit path.');
 const expiry=Math.floor(now/1000)+300;
 const enc=new TextEncoder();const key=await crypto.subtle.importKey('raw',enc.encode(cfg.secret),{name:'HMAC',hash:'SHA-1'},false,['sign']);
 const digest=new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(path.slice(1)+expiry)));
 const signature=Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('');
 return cfg.endpoint+path+'?ik-t='+expiry+'&ik-s='+signature;
}
export async function fetchImageKit(cfg:ImageKitConfig,path:string){
 const url=await signedImageKitUrl(cfg,path);
 const r=await imageKitRequest(url,{headers:{Accept:'image/jpeg,image/png,image/webp,image/gif,image/avif'}},30000);
 if(!r.ok)throw new Error('ImageKit delivery failed.');
 if(Number(r.headers.get('content-length')||0)>IMAGE_UPLOAD_LIMIT||!r.body)throw new Error('ImageKit response too large or empty.');
 const reader=r.body.getReader();let size=0;const chunks:Uint8Array[]=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>IMAGE_UPLOAD_LIMIT)throw new Error('ImageKit response too large.');chunks.push(value);}}finally{try{await reader.cancel();}catch{}reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 const mime=rasterMime(bytes);if(!mime)throw new Error('Invalid hosted image.');
 return {bytes,mime};
}
export async function removeImageKit(cfg:ImageKitConfig,fileId:string){
 if(!/^[A-Za-z0-9_-]{8,128}$/.test(fileId))throw new Error('Invalid ImageKit file ID.');
 const r=await imageKitRequest('https://api.imagekit.io/v1/files/'+fileId,{method:'DELETE',headers:{Authorization:authorization(cfg)}},10000);
 if(!r.ok&&r.status!==404)throw new Error('ImageKit cleanup failed.');
}
