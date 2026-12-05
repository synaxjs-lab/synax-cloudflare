import React,{useEffect,useRef,useState,useImperativeHandle,forwardRef} from 'react';
import {createPortal} from 'react-dom';
import {socketService} from '../services/socket';
import {ApiService} from '../services/api';
import {attachmentKind,validTransferMeta,validTransferSize,MEMORY_LIMIT,CHUNK,WINDOW_BYTES,ACK_BYTES,APPROVAL_TIMEOUT,CONNECT_TIMEOUT,IDLE_TIMEOUT} from '../../shared/transfer-policy';
type Offer={id:string;name:string;size:number;mime:string;mode:'direct'|'stored';sdp?:RTCSessionDescriptionInit};
type Saved={url:string;name:string;remove?:()=>Promise<void>};
type Sink={write:(b:ArrayBuffer)=>Promise<void>;finish:()=>Promise<Saved>;abort:()=>Promise<void>};
type Session={meta:Offer;file?:File;resolve?:(id:string)=>void;reject?:(e:Error)=>void;progress?:(n:number)=>void;phase:'waiting'|'approval'|'approved'|'connecting'|'sending'|'receiving'|'complete';pc?:RTCPeerConnection;store?:Sink;timer?:ReturnType<typeof setTimeout>;lastPaint?:number;turn?:boolean};
const fallback:RTCIceServer[]=[{urls:['stun:stun.cloudflare.com:3478','stun:stun.l.google.com:19302']}];
async function iceConfig():Promise<{servers:RTCIceServer[];turn:boolean}>{
 const token=ApiService.getToken(); if(!token)return {servers:fallback,turn:false};
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),7000);
 try{const r=await fetch('/api/call/ice-servers',{headers:{Authorization:'Bearer '+token},cache:'no-store',signal:abort.signal});const x=await r.json();
 if(r.ok&&Array.isArray(x.iceServers)&&x.iceServers.length)return {servers:x.iceServers,turn:!!x.turnConfigured};}catch{}finally{clearTimeout(timer);}
 return {servers:fallback,turn:false};
}
// A slow STUN server must not throw away already gathered candidates.
async function gather(pc:RTCPeerConnection){
 if(pc.iceGatheringState!=='complete')await new Promise<void>(resolve=>{const finish=()=>{clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',check);resolve();};const timer=setTimeout(finish,18000);function check(){if(pc.iceGatheringState==='complete'||pc.signalingState==='closed')finish();}pc.addEventListener('icegatheringstatechange',check);check();});
 if(pc.signalingState!=='closed'&&!/a=candidate:/i.test(pc.localDescription?.sdp||''))throw new Error('No network candidates found. Reconnect to the internet and retry.');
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

export type DirectTransferHandle={sendFile:(file:File,onProgress?:(n:number)=>void)=>Promise<void>;approveFile:(file:File)=>Promise<string>};
type Props={disabled:boolean;imageEnabled:boolean;fileEnabled:boolean;voiceEnabled:boolean};
const readable=(n:number)=>n<1024?`${n} B`:n<1048576?`${(n/1024).toFixed(1)} KB`:`${(n/1048576).toFixed(1)} MB`;
export const DirectTransfer=forwardRef<DirectTransferHandle,Props>(function DirectTransfer(props,ref){
 const active=useRef<Session|null>(null),saved=useRef<Saved[]>([]),policy=useRef(props);policy.current=props;
 const [offer,setOffer]=useState<Offer|null>(null),[status,setStatus]=useState(''),[meta,setMeta]=useState<Offer|null>(null),[progress,setProgress]=useState(0),[busy,setBusy]=useState(false),[downloads,setDownloads]=useState<Saved[]>([]);
 const decisionRef=useRef<HTMLButtonElement>(null);
 const current=(s:Session)=>active.current===s;
 const allowed=(o:Offer)=>!policy.current.disabled&&(o.mode==='direct'?policy.current.fileEnabled&&policy.current.imageEnabled&&policy.current.voiceEnabled:attachmentKind(o.mime,o.name)==='image'?policy.current.imageEnabled:policy.current.fileEnabled);
 const releaseSaved=(url?:string)=>{const old=saved.current.filter(x=>!url||x.url===url);saved.current=saved.current.filter(x=>url&&x.url!==url);for(const item of old){URL.revokeObjectURL(item.url);void item.remove?.();}if(url)setDownloads([...saved.current]);};
 const close=(s:Session)=>{if(!current(s))return;active.current=null;if(s.timer)clearTimeout(s.timer);s.pc?.close();if(s.store)void s.store.abort();setOffer(null);setBusy(false);};
 const emit=async(s:Session,kind:string,extra:object={})=>{if(!current(s))throw new Error('Transfer cancelled.');const ok=await socketService.sendDirectSignal({kind,...s.meta,sdp:undefined,...extra});if(!current(s))throw new Error('Transfer cancelled.');if(!ok)throw new Error('Unable to reconnect to chat. Retry when both users are online.');};
 const fail=(s:Session,reason:string,notify=true)=>{if(!current(s))return;if(notify)socketService.send({type:'direct:signal',kind:'cancel',...s.meta,sdp:undefined,reason:reason.slice(0,240)});s.reject?.(new Error(reason));close(s);setStatus(reason);};
 const watch=(s:Session,ms:number,reason:string)=>{if(s.timer)clearTimeout(s.timer);s.timer=setTimeout(()=>fail(s,reason),ms);};
 const idle=(s:Session)=>watch(s,IDLE_TIMEOUT,'No transfer progress for 2 minutes. Please retry.');
 const paint=(s:Session,n:number)=>{if(!current(s))return;const now=performance.now();if(n===100||now-(s.lastPaint||0)>100){s.lastPaint=now;setProgress(n);s.progress?.(n);}};
 const connection=async(s:Session)=>{const ice=await iceConfig();if(!current(s))throw new Error('Transfer cancelled.');s.turn=ice.turn;const p=new RTCPeerConnection({iceServers:ice.servers});s.pc=p;p.onconnectionstatechange=()=>{if(current(s)&&p.connectionState==='failed'&&s.phase!=='complete')fail(s,ice.turn?'Peer connection failed. Retry with both devices online.':'Direct connection unavailable on this network. Try another network or configure a TURN relay.');};return p;};
 const startSender=async(s:Session)=>{
  s.phase='connecting';setStatus('Connecting securely…');watch(s,CONNECT_TIMEOUT,'Connection setup timed out. Both devices must stay online.');
  try{const file=s.file!,p=await connection(s),ch=p.createDataChannel('file',{ordered:true});ch.binaryType='arraybuffer';let ack=0,offset=0,finished=false;
   ch.onclose=()=>{if(current(s)&&!finished)fail(s,'Connection closed before receipt was confirmed.');};
   ch.onerror=()=>{if(current(s)&&!finished)fail(s,'Data channel failed. Retry the transfer.');};
   ch.onmessage=e=>{if(!current(s)||typeof e.data!=='string')return;if(e.data==='received'&&offset===file.size){finished=true;s.phase='complete';paint(s,100);s.resolve?.(s.meta.id);close(s);setStatus('File delivered · confirmed by recipient');return;}if(e.data.startsWith('ack:')){const n=Number(e.data.slice(4));if(Number.isSafeInteger(n)&&n>ack&&n<=offset){ack=n;paint(s,Math.min(99,Math.floor(ack*100/file.size)));idle(s);}}};
   ch.onopen=async()=>{if(!current(s))return;s.phase='sending';setStatus('Sending directly…');idle(s);try{
    while(offset<file.size){while(ch.bufferedAmount>256*1024||offset-ack>=WINDOW_BYTES){if(ch.readyState!=='open'||!current(s))throw new Error('Transfer interrupted.');await new Promise(r=>setTimeout(r,20));}
     if(!current(s)||ch.readyState!=='open')return;const bytes=await file.slice(offset,offset+CHUNK).arrayBuffer();if(!current(s)||ch.readyState!=='open')return;ch.send(bytes);offset+=bytes.byteLength;
    }ch.send('done');setStatus('Waiting for verified receipt…');
   }catch(e){if(current(s))fail(s,(e as Error).message);}};
   await p.setLocalDescription(await p.createOffer());await gather(p);if(current(s))await emit(s,'offer',{sdp:p.localDescription});
  }catch(e){if(current(s))fail(s,(e as Error).message);}
 };
 const startReceiver=async(s:Session,description:RTCSessionDescriptionInit)=>{
  s.phase='connecting';setStatus('Preparing storage and connection…');watch(s,CONNECT_TIMEOUT,'Connection setup timed out.');
  try{const store=await makeSink(s.meta);if(!current(s)){await store.abort();return;}s.store=store;const p=await connection(s);
   p.ondatachannel=e=>{const ch=e.channel;if(ch.label!=='file'){ch.close();return;}ch.binaryType='arraybuffer';let count=0,queued=0,lastAck=0,finishing=false;let chain=Promise.resolve();
    ch.onopen=()=>{if(current(s)){s.phase='receiving';setStatus('Receiving directly…');idle(s);}};
    ch.onerror=()=>{if(current(s)&&s.phase!=='complete')fail(s,'Data channel failed.');};
    ch.onclose=()=>{if(current(s)){if(s.phase==='complete')close(s);else fail(s,'Transfer interrupted before completion.');}};
    ch.onmessage=event=>{if(!current(s)||finishing)return;const data=event.data;if(data==='done')finishing=true;else if(!(data instanceof ArrayBuffer)||data.byteLength>CHUNK||data.byteLength===0||count+queued+data.byteLength>s.meta.size||queued+data.byteLength>WINDOW_BYTES+CHUNK){fail(s,'Invalid transfer data.');return;}else queued+=data.byteLength;
     chain=chain.then(async()=>{if(!current(s))return;
      if(data==='done'){if(count!==s.meta.size)throw new Error('File size mismatch.');const result=await store.finish();if(!current(s)){URL.revokeObjectURL(result.url);await result.remove?.();return;}s.store=undefined;saved.current=[...saved.current,result];setDownloads([...saved.current]);paint(s,100);s.phase='complete';setStatus('File received · ready to save');if(s.timer)clearTimeout(s.timer);s.timer=setTimeout(()=>close(s),8000);ch.send('received');return;}
      await store.write(data);if(!current(s))return;count+=data.byteLength;queued-=data.byteLength;if(count-lastAck>=ACK_BYTES||count===s.meta.size){ch.send('ack:'+count);lastAck=count;}paint(s,Math.min(99,Math.floor(count*100/s.meta.size)));idle(s);
     }).catch(e=>{if(current(s)&&s.phase!=='complete')fail(s,(e as Error).message);});
    };
   };
   await p.setRemoteDescription(description);await p.setLocalDescription(await p.createAnswer());await gather(p);if(current(s))await emit(s,'answer',{sdp:p.localDescription});
  }catch(e){if(current(s))fail(s,(e as Error).message);}
 };
 useEffect(()=>socketService.on('direct:signal',async d=>{
  let s=active.current;
  if(d.kind==='request'){
   if(s?.meta.id===d.id)return;
   if(s?.phase==='complete'){close(s);s=null;}
   if(s||!validTransferMeta(d)||!allowed(d)){socketService.send({type:'direct:signal',kind:'reject',id:d.id,reason:s?'Recipient is busy.':'Attachment sharing is unavailable.'});return;}
   s={meta:{id:d.id,name:d.name,size:d.size,mime:d.mime,mode:d.mode},phase:'approval'};active.current=s;setMeta(s.meta);setOffer(s.meta);setProgress(0);setBusy(true);setStatus('Incoming attachment');watch(s,APPROVAL_TIMEOUT,'Incoming request expired.');return;
  }
  if(!s||d.id!==s.meta.id)return;
  if(d.kind==='reject'||d.kind==='cancel'){if(s.phase==='complete')return;fail(s,String(d.reason||'Transfer cancelled.'),false);return;}
  if(d.kind==='approve'&&s.phase==='waiting'&&s.file){
   if(s.meta.mode==='stored'){s.resolve?.(s.meta.id);close(s);setStatus('Approved · uploading to chat');}else void startSender(s);return;
  }
  if(d.kind==='offer'&&s.phase==='approved'&&!s.file&&d.sdp?.type==='offer'){void startReceiver(s,d.sdp);return;}
  if(d.kind==='answer'&&s.phase==='connecting'&&s.file&&s.pc&&d.sdp?.type==='answer'){
   try{await s.pc.setRemoteDescription(d.sdp);}catch{if(current(s))fail(s,'Unable to apply peer connection answer.');}
  }
 }),[]);
 useEffect(()=>{const s=active.current;if(s&&!allowed(s.meta))fail(s,'Attachment sharing is disabled.');},[props.disabled,props.imageEnabled,props.fileEnabled,props.voiceEnabled]);
 useEffect(()=>{if(offer)decisionRef.current?.focus();},[offer]);
 useEffect(()=>()=>{const s=active.current;active.current=null;if(s){if(s.timer)clearTimeout(s.timer);s.pc?.close();if(s.store)void s.store.abort();s.reject?.(new Error('Transfer closed.'));}releaseSaved();},[]);
 function begin(file:File,mode:Offer['mode'],onProgress?:(n:number)=>void){
  if(active.current)return Promise.reject(new Error('Another attachment is awaiting approval or transferring.'));
  if(!validTransferSize(file.size))return Promise.reject(new Error('Choose a nonempty file.'));
  const o:Offer={id:crypto.randomUUID(),name:file.name.slice(0,180),size:file.size,mime:file.type.slice(0,120),mode};
  if(!validTransferMeta(o)||!allowed(o))return Promise.reject(new Error('This attachment type is disabled or unsupported.'));
  return new Promise<string>((resolve,reject)=>{const s:Session={meta:o,file,resolve,reject,progress:onProgress,phase:'waiting'};active.current=s;setMeta(o);setBusy(true);setProgress(0);setStatus('Waiting for recipient approval…');watch(s,APPROVAL_TIMEOUT,'Recipient did not approve the request in time.');void emit(s,'request').catch(e=>{if(current(s))fail(s,(e as Error).message,false);});});
 }
 async function accept(){const s=active.current;if(!s||s.phase!=='approval'||!allowed(s.meta))return;setOffer(null);s.phase='approved';setStatus('Approved · waiting for sender…');watch(s,CONNECT_TIMEOUT,'Sender did not start the transfer.');try{await emit(s,'approve');if(current(s)&&s.meta.mode==='stored'){close(s);setStatus('Approved · attachment will appear in chat');}}catch(e){if(current(s))fail(s,(e as Error).message,false);}}
 async function decline(){const s=active.current;if(!s||s.phase!=='approval')return;s.phase='complete';setOffer(null);try{await emit(s,'reject',{reason:'Recipient declined the attachment.'});}catch{}if(current(s)){close(s);setStatus('Attachment declined');}}
 useImperativeHandle(ref,()=>({sendFile:(file,onProgress)=>begin(file,'direct',onProgress).then(()=>undefined),approveFile:file=>begin(file,'stored')}));
 return <><div className="sx-transfer-wrap">{!props.disabled&&props.fileEnabled&&props.imageEnabled&&props.voiceEnabled&&<label className="sx-transfer-trigger">↗ Direct transfer<input type="file" className="hidden" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void begin(f,'direct').catch(e=>setStatus(e.message));}}/></label>}
 {(status||downloads.length>0)&&<div className="sx-transfer-card"><div className="sx-transfer-info"><span className="sx-transfer-icon" aria-hidden="true">{downloads.length?'✓':'↔'}</span><div><strong>{meta?.name||downloads[0]?.name||'File transfer'}</strong><small role="status">{status}{meta?' · '+readable(meta.size):''}</small></div>{busy&&!offer&&<button type="button" onClick={()=>{const s=active.current;if(s)fail(s,'Transfer cancelled.');}}>Cancel</button>}{!busy&&<button type="button" aria-label="Dismiss transfer status" onClick={()=>{setStatus('');setMeta(null);}}>×</button>}</div>{busy&&!offer&&active.current?.phase!=='waiting'&&<div className="sx-transfer-meter"><progress max={100} value={progress}/><span>{progress}%</span></div>}{downloads.map(download=><div className="sx-transfer-download" key={download.url}><a className="sx-transfer-save" href={download.url} download={download.name}>Save {download.name}</a><button type="button" aria-label={"Dismiss "+download.name} onClick={()=>releaseSaved(download.url)}>×</button></div>)}</div>}</div>
 {offer&&createPortal(<div className="sx-transfer-backdrop"><section role="alertdialog" aria-modal="true" aria-labelledby="sx-transfer-heading" aria-describedby="sx-transfer-detail" className="sx-transfer-dialog" onKeyDown={e=>{if(e.key==='Escape')void decline();if(e.key==='Tab'){e.preventDefault();const buttons=e.currentTarget.querySelectorAll('button');const next=document.activeElement===buttons[0]?buttons[1]:buttons[0];next?.focus();}}}><span className="sx-transfer-dialog-icon" aria-hidden="true">↓</span><h2 id="sx-transfer-heading">Incoming attachment</h2><p id="sx-transfer-detail">Your partner wants to send a file. Nothing is transferred until you accept.</p><div className="sx-transfer-file"><strong>{offer.name}</strong><small>{readable(offer.size)} · {offer.mode==='direct'?'Device-to-device':'Chat attachment'}</small></div><div className="sx-transfer-actions"><button ref={decisionRef} type="button" onClick={()=>void decline()}>Decline</button><button type="button" onClick={()=>void accept()}>Accept</button></div></section></div>,document.body)}
 </>;
});
