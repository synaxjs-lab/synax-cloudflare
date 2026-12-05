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
 const secret=String(env.IMAGEKIT_PRIVATE_KEY||'').trim(),endpoint=String(env.IMAGEKIT_URL_ENDPOINT||'').trim().replace(/\/+$/,'');
 const publicKey=String(env.IMAGEKIT_PUBLIC_KEY||'').trim();
 if(!secret&&!endpoint&&!publicKey)return null;
 if(!secret||!/^https:\/\/ik\.imagekit\.io\/[A-Za-z0-9_-]+$/.test(endpoint)||!/^[\x21-\x7e]+$/.test(secret)||secret.includes(':'))throw new ImageKitUploadError('IK_CONFIG','ImageKit configuration incomplete or invalid. Check the Worker runtime variables.');
 return {secret,endpoint};
}
export type ImageKitConfig=NonNullable<ReturnType<typeof imageKitConfig>>;
const authorization=(cfg:ImageKitConfig)=>'Basic '+btoa(cfg.secret+':');
export async function uploadImageKit(cfg:ImageKitConfig,id:string,bytes:Uint8Array,mime:string){
 if(!validId(id)||!bytes.length||bytes.length>IMAGE_UPLOAD_LIMIT||!extensions[mime]||rasterMime(bytes)!==mime)throw new ImageKitUploadError('IK_IMAGE','Unsupported image data. Try a standard JPG or PNG.');
 const name='synax_'+id.replace(/-/g,'')+'.'+extensions[mime];
 const path='/synax/'+name;
 const body=new FormData();
 body.append('file',new Blob([new Uint8Array(bytes)],{type:mime}),name);
 body.append('fileName',name);body.append('folder','/synax');body.append('isPrivateFile','true');
 body.append('useUniqueFileName','false');body.append('overwriteFile','false');body.append('responseFields','isPrivateFile');
 let response:Response;
 try {response=await fetch('https://upload.imagekit.io/api/v1/files/upload',{method:'POST',headers:{Authorization:authorization(cfg)},body,signal:AbortSignal.timeout(85000),redirect:'error'});}
 catch (error) {const timeout=error instanceof Error && ['AbortError','TimeoutError'].includes(error.name);throw new ImageKitUploadError(timeout?'IK_TIMEOUT':'IK_NETWORK',timeout?'ImageKit did not respond in time. Retry the image.':'Worker could not connect to ImageKit.');}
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
 const r=await fetch(url,{signal:AbortSignal.timeout(30000),redirect:'error',headers:{Accept:'image/jpeg,image/png,image/webp,image/gif,image/avif'}});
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
 const r=await fetch('https://api.imagekit.io/v1/files/'+fileId,{method:'DELETE',headers:{Authorization:authorization(cfg)},signal:AbortSignal.timeout(10000),redirect:'error'});
 if(!r.ok&&r.status!==404)throw new Error('ImageKit cleanup failed.');
}
