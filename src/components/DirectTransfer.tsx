import React,{useEffect,useRef,useState,useImperativeHandle,forwardRef} from 'react';
import {socketService} from '../services/socket';
import {validTransferSize, MEMORY_LIMIT, CHUNK, WINDOW_BYTES} from '../../shared/transfer-policy';
type Offer={id:string;name:string;size:number;mime:string;sdp:RTCSessionDescriptionInit};
type Saved={url:string;name:string;remove?:()=>Promise<void>};
type Sink={write:(b:ArrayBuffer)=>Promise<void>;finish:()=>Promise<Saved>;abort:()=>Promise<void>};
async function gather(pc:RTCPeerConnection){
 if(pc.iceGatheringState==='complete')return;
 await new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>{pc.removeEventListener('icegatheringstatechange',check);reject(new Error('Connection discovery timed out.'));},15000);function check(){if(pc.iceGatheringState==='complete'){clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',check);resolve();}}pc.addEventListener('icegatheringstatechange',check);check();});
}
async function makeSink(o:Offer):Promise<Sink>{
 // OPFS avoids accumulating all of a large file in JavaScript memory.
 if(navigator.storage?.getDirectory){
  let dir:FileSystemDirectoryHandle|undefined;const key='synax-transfer-'+o.id;
  try{
   const estimate=await navigator.storage.estimate();
   if(estimate.quota!==undefined&&estimate.usage!==undefined&&estimate.quota-estimate.usage<o.size)throw new Error('Not enough browser storage.');
   dir=await navigator.storage.getDirectory();const handle=await dir.getFileHandle(key,{create:true});const writer=await handle.createWritable();
   const remove=async()=>{try{await dir!.removeEntry(key);}catch{}};
   return {write:async b=>{await writer.write(b);},finish:async()=>{await writer.close();const file=await handle.getFile();if(file.size!==o.size)throw new Error('Saved file size mismatch.');return {url:URL.createObjectURL(file),name:o.name,remove};},abort:async()=>{try{await writer.abort();}catch{}await remove();}};
  }catch(e){if(dir)try{await dir.removeEntry(key);}catch{}if(o.size>MEMORY_LIMIT)throw new Error('This device could not allocate space for this file. Try freeing browser storage or use another browser.');}
 }
 if(o.size>MEMORY_LIMIT)throw new Error('This browser cannot stream large files to disk. Use an OPFS-capable browser such as current Chrome or Edge.');
 let parts:ArrayBuffer[]=[];
 return {write:async b=>{parts.push(b);},finish:async()=>{const blob=new Blob(parts,{type:'application/octet-stream'});parts=[];return {url:URL.createObjectURL(blob),name:o.name};},abort:async()=>{parts=[];}};
}
export type DirectTransferHandle={sendFile:(file:File,onProgress?:(n:number)=>void)=>Promise<void>};
export const DirectTransfer=forwardRef<DirectTransferHandle,{disabled:boolean}>(function DirectTransfer({disabled},ref){
 const pc=useRef<RTCPeerConnection|null>(null),id=useRef(''),pending=useRef<Offer|null>(null),saved=useRef<Saved|null>(null),sink=useRef<Sink|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null),disabledRef=useRef(disabled),completion=useRef<{resolve:()=>void;reject:(e:Error)=>void;progress?:(n:number)=>void}|null>(null);
 disabledRef.current=disabled;
 const [offer,setOffer]=useState<Offer|null>(null),[status,setStatus]=useState(''),[progress,setProgress]=useState(0),[busy,setBusy]=useState(false),[download,setDownload]=useState<Saved|null>(null);
 const releaseSaved=()=>{const old=saved.current;saved.current=null;if(old){URL.revokeObjectURL(old.url);void old.remove?.();}};
 const close=()=>{if(timer.current)clearTimeout(timer.current);timer.current=null;const old=pc.current;pc.current=null;old?.close();const store=sink.current;sink.current=null;if(store)void store.abort();id.current='';pending.current=null;setOffer(null);setBusy(false);};
 const fail=(reason:string,notify=true)=>{const done=completion.current;completion.current=null;done?.reject(new Error(reason));if(notify&&id.current)socketService.send({type:'direct:signal',kind:'cancel',id:id.current,reason:reason.slice(0,240)});close();setStatus(reason);};
 const watch=()=>{if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>fail('Transfer timed out. Please retry.'),90000);};
 const signal=(kind:string,extra:object={})=>{if(!socketService.isRealtimeReady()||!socketService.send({type:'direct:signal',kind,id:id.current,...extra}))throw new Error('Chat connection unavailable.');};
 const connection=()=>{const p=new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}]});pc.current=p;p.onconnectionstatechange=()=>{if(pc.current===p&&p.connectionState==='failed')fail('Direct connection failed on this network.');};return p;};
 useEffect(()=>{const off=socketService.on('direct:signal',async d=>{
  if(d.kind==='offer'){if(disabledRef.current||id.current||!validTransferSize(d.size)||typeof d.name!=='string'||!d.sdp){socketService.send({type:'direct:signal',kind:'reject',id:d.id,reason:'Recipient unavailable or invalid file.'});return;}id.current=d.id;pending.current=d;setOffer(d);setBusy(true);setStatus('Incoming direct transfer');watch();return;}
  if(d.id!==id.current)return;if(d.kind==='answer'&&pc.current){try{await pc.current.setRemoteDescription(d.sdp);watch();}catch{fail('Unable to connect.');}}else if(d.kind==='reject'||d.kind==='cancel')fail(String(d.reason||'Transfer cancelled.'),false);
 });return off;},[]);
 useEffect(()=>{if(disabled&&id.current)fail('Messaging disabled.');},[disabled]);
 useEffect(()=>()=>{pc.current?.close();if(timer.current)clearTimeout(timer.current);if(sink.current)void sink.current.abort();completion.current?.reject(new Error('Transfer closed.'));completion.current=null;releaseSaved();},[]);
 async function send(file:File){
  if(disabled||id.current)return;if(!validTransferSize(file.size)){setStatus('Choose a nonempty file.');return;}
  try{
   if(!socketService.isRealtimeReady())throw new Error('Chat connection unavailable.');
   id.current=crypto.randomUUID();setBusy(true);setProgress(0);setStatus('Waiting for recipient…');watch();
   const p=connection(),ch=p.createDataChannel('file',{ordered:true});ch.binaryType='arraybuffer';let ack=0;
   ch.onclose=()=>{if(pc.current===p)fail('Connection closed before confirmation.');};
   ch.onmessage=e=>{if(e.data==='received'){const done=completion.current;completion.current=null;done?.progress?.(100);done?.resolve();close();setProgress(100);setStatus('File received successfully.');return;}if(typeof e.data==='string'&&e.data.startsWith('ack:')){const n=Number(e.data.slice(4));if(Number.isSafeInteger(n)&&n>ack&&n<=file.size){ack=n;watch();}}};
   ch.onopen=async()=>{try{
    setStatus('Sending directly…');let offset=0;
    while(offset<file.size){
     while(ch.bufferedAmount>256*1024||offset-ack>=WINDOW_BYTES){if(ch.readyState!=='open'||pc.current!==p)throw new Error('Transfer interrupted.');await new Promise(r=>setTimeout(r,30));}
     if(pc.current!==p||ch.readyState!=='open')throw new Error('Transfer cancelled.');
     const bytes=await file.slice(offset,offset+CHUNK).arrayBuffer();if(pc.current!==p)return;ch.send(bytes);offset+=bytes.byteLength;const percent=Math.min(99,Math.round(offset*100/file.size));setProgress(percent);completion.current?.progress?.(percent);watch();
    }
    ch.send('done');setStatus('Waiting for confirmation…');
   }catch(e){if(pc.current===p)fail(String(e));}};
   await p.setLocalDescription(await p.createOffer());await gather(p);if(pc.current!==p)return;signal('offer',{sdp:p.localDescription,name:file.name.slice(0,180),size:file.size,mime:file.type});
  }catch(e){fail(String(e));}
 }
 async function accept(){
  const o=pending.current;if(!o||disabled)return;setOffer(null);setProgress(0);setStatus('Preparing file storage…');watch();
  try{
   const store=await makeSink(o);if(id.current!==o.id){await store.abort();return;}sink.current=store;setStatus('Connecting…');
   const p=connection();p.ondatachannel=e=>{const ch=e.channel;ch.binaryType='arraybuffer';let count=0,queued=0,completed=false,finishing=false,chain=Promise.resolve();
    ch.onclose=()=>{if(pc.current===p){if(completed)close();else fail('Transfer interrupted.');}};
    ch.onmessage=event=>{
     if(pc.current!==p||finishing)return;
     const data=event.data;if(data==='done'){finishing=true;}else if(!(data instanceof ArrayBuffer)||data.byteLength>CHUNK||data.byteLength===0||count+queued+data.byteLength>o.size||queued+data.byteLength>WINDOW_BYTES+CHUNK){fail('Invalid transfer data.');return;}else queued+=data.byteLength;
     chain=chain.then(async()=>{if(pc.current!==p)return;
      if(data==='done'){if(count!==o.size)throw new Error('File size mismatch.');const result=await store.finish();if(pc.current!==p){URL.revokeObjectURL(result.url);await result.remove?.();return;}sink.current=null;releaseSaved();saved.current=result;setDownload(result);setProgress(100);setStatus('Received. Save the file below.');completed=true;ch.send('received');if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>close(),3000);return;}
      await store.write(data);if(pc.current!==p)return;count+=data.byteLength;queued-=data.byteLength;ch.send('ack:'+count);setProgress(Math.min(99,Math.round(count*100/o.size)));watch();
     }).catch(e=>{if(pc.current===p)fail(String(e));});
    };
   };
   await p.setRemoteDescription(o.sdp);await p.setLocalDescription(await p.createAnswer());await gather(p);if(pc.current===p)signal('answer',{sdp:p.localDescription});
  }catch(e){if(id.current===o.id)fail(String(e));}
 }
 useImperativeHandle(ref,()=>({sendFile(file,onProgress){if(disabled||id.current||completion.current)return Promise.reject(new Error('Direct transfer is busy or unavailable.'));if(!validTransferSize(file.size))return Promise.reject(new Error('Choose a nonempty file.'));return new Promise<void>((resolve,reject)=>{completion.current={resolve,reject,progress:onProgress};void send(file);});}}));
 return <div className="px-3 py-1 text-xs text-slate-300 flex flex-wrap items-center gap-2"><label className="cursor-pointer text-indigo-300">Direct file transfer<input type="file" className="hidden" disabled={disabled||busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void send(f);}}/></label>{offer&&<><span>{offer.name} ({(offer.size/1048576).toFixed(1)} MB)</span><button onClick={()=>void accept()}>Accept</button><button onClick={()=>{try{signal('reject',{reason:'Recipient declined.'});}catch{}close();setStatus('Declined.');}}>Decline</button></>}{busy&&!offer&&<button onClick={()=>fail('Cancelled.')}>Cancel</button>}{status&&<span role="status">{status} {busy?`${progress}%`:''}</span>}{download&&<><a className="text-indigo-300 underline" href={download.url} download={download.name}>Save {download.name}</a><button onClick={()=>{releaseSaved();setDownload(null);}}>Dismiss</button></>}</div>;
});
