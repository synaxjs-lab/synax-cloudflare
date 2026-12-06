import type {SongStatus} from '../../shared/music-status';
import { ApiService } from './api';
export async function workspace(path:string, body?:unknown, signal?:AbortSignal, timeoutMs=15000) {
 const token=ApiService.getToken();if(!token)throw new Error('Sign in again.');
 const binary=body instanceof Blob;
 const controller=new AbortController();
 const abort=()=>controller.abort();
 if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
 let timedOut=false;
 const timer=window.setTimeout(()=>{timedOut=true;abort();},timeoutMs);
 try {
  const res=await fetch('/api/workspace/'+path,{method:body===undefined?'GET':'POST',headers:{Authorization:`Bearer ${token}`,...(body===undefined?{}:{'Content-Type':binary?body.type:'application/json'})},body:body===undefined?undefined:binary?body:JSON.stringify(body),signal:controller.signal,cache:'no-store'});
  if(res.ok&&path==='background/image')return await res.blob();
  const data=await res.json().catch(e=>{if(controller.signal.aborted)throw e;return {error:'Server returned an unexpected response.'};});
  if(!res.ok)throw new Error(data.error||`Request failed (${res.status})`);
  return data;
 } catch(e){if(timedOut)throw new Error(path.startsWith('music/search')?'Music search timed out. Please try again.':'Request timed out. Please try again.');if(signal?.aborted)throw e;if(controller.signal.aborted||(e instanceof Error&&e.name==='AbortError'))throw new Error('Connection interrupted. Please try again.');if(e instanceof TypeError)throw new Error('Connection failed. Check your internet and retry.');throw e;} finally {window.clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}
export type Status={activity:string;privacy:'exact'|'rounded';focus_until:number;updated_at?:number;song?:SongStatus|null};
export const emptyStatus:Status={activity:'',privacy:'rounded',focus_until:0,updated_at:0,song:null};
