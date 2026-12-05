export const MEMORY_LIMIT=100*1024*1024;
export const CHUNK=16384;
export const WINDOW_BYTES=1024*1024;
export const ACK_BYTES=128*1024;
export const APPROVAL_TIMEOUT=180_000;
export const CONNECT_TIMEOUT=75_000;
export const IDLE_TIMEOUT=120_000;
export const STORED_LIMIT=5*1024*1024; // legacy stored approvals / voice notes
export const IMAGE_UPLOAD_LIMIT=10*1024*1024;
export const validTransferSize=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0;
export function attachmentKind(mime:string,name:string):'image'|'video'|'file'{
 const m=mime.toLowerCase();
 if(m.startsWith('video/')||/\.(mp4|m4v|mov|webm|3gp|3gpp|avi|mkv)$/i.test(name))return 'video';
 if(m.startsWith('image/')||/\.(jpe?g|png|webp|gif|avif|heic|heif|bmp|tiff?)$/i.test(name))return 'image';
 return 'file';
}
export function attachmentRoute(mime:string,name:string,size:number):'direct'|'stored'{
 return attachmentKind(mime,name)==='image'?'stored':'direct';
}
export function validTransferMeta(d:any):boolean{
 return !!d&&validTransferSize(d.size)&&typeof d.name==='string'&&d.name.length>0&&d.name.length<=180&&typeof d.mime==='string'&&d.mime.length<=120&&['direct','stored'].includes(d.mode)&&
 (d.mode==='direct'||(attachmentKind(d.mime,d.name)!=='video'&&d.size<=STORED_LIMIT));
}
