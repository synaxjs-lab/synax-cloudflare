import {rankSongs,youtubeId,youtubeSong,type SongStatus,musicMetadataTtl} from '../shared/music-status.ts';
class CatalogFailure extends Error {
 constructor(message:string){super(message);this.name='CatalogFailure';}
}
function keyFrom(value:unknown){
 const key=typeof value==='string'?value.trim():'';
 if(!/^[A-Za-z0-9_-]{20,100}$/.test(key))throw new CatalogFailure('YouTube music search needs a valid YOUTUBE_API_KEY in Cloudflare Worker secrets.');
 return key;
}
async function api(resource:'search'|'videos',params:Record<string,string>,key:string,fetcher:typeof fetch,timeoutMs:number){
 const url=new URL('https://www.googleapis.com/youtube/v3/'+resource);
 url.search=new URLSearchParams({...params,key}).toString();
 const controller=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;
 const work=async()=>{
  const res=await fetcher(url,{signal:controller.signal,redirect:'manual',headers:{Accept:'application/json'}});
  const data=await res.json().catch(()=>null) as any;
  if(!res.ok){
   const reason=data?.error?.errors?.[0]?.reason;
   if(res.status===429||['quotaExceeded','dailyLimitExceeded','rateLimitExceeded','userRateLimitExceeded'].includes(reason))throw new CatalogFailure('YouTube search quota reached. Try again after the quota resets.');
   if(res.status===401||res.status===403||reason==='keyInvalid'||reason==='accessNotConfigured')throw new CatalogFailure('YouTube API access rejected. Check the API key and that YouTube Data API v3 is enabled.');
   throw new CatalogFailure('YouTube catalog request failed. Please retry.');
  }
  if(!Array.isArray(data?.items))throw new CatalogFailure('YouTube returned an unexpected response. Please retry.');
  return data.items as any[];
 };
 try{return await Promise.race([work(),new Promise<never>((_,reject)=>{timer=setTimeout(()=>{reject(new CatalogFailure('YouTube search timed out. Please retry.'));controller.abort();},timeoutMs);})]);}
 catch(e){if(e instanceof CatalogFailure)throw e;throw new CatalogFailure('Could not connect to YouTube. Please retry.');}
 finally{clearTimeout(timer);}
}
export async function youtubeCatalog(term:string,lookup:boolean,secret:unknown,fetcher:typeof fetch=fetch,timeoutMs=12000):Promise<SongStatus[]>{
 const key=keyFrom(secret);let ids:string[];
 if(lookup){if(!youtubeId(term))return [];ids=[term];}
 else {
  const results=await api('search',{part:'snippet',type:'video',videoCategoryId:'10',videoEmbeddable:'true',videoSyndicated:'true',safeSearch:'strict',regionCode:'IN',maxResults:'50',q:term},key,fetcher,timeoutMs);
  ids=[...new Set(results.map(x=>x?.id?.videoId).filter(youtubeId))].slice(0,50);
 }
 if(!ids.length)return [];
 const rows=await api('videos',{part:'snippet,contentDetails,status',id:ids.join(',')},key,fetcher,timeoutMs);
 const allowed=new Set(ids);
 const byId=new Map(rows.filter(x=>allowed.has(x?.id)).map(x=>[x.id,youtubeSong(x)]));
 return rankSongs(ids.map(id=>byId.get(id)).filter((s):s is SongStatus=>!!s),lookup?'':term);
}
// Refresh cached provider metadata before 30 days. Never touch Apple or other state.
// Conditional updates avoid overwriting a concurrent user selection.
export async function maintainYoutubeMetadata(db:any,secret:unknown,now=Date.now(),fetcher:typeof fetch=fetch){
 const rows=await db.prepare('SELECT user_id,song FROM synax_music_status').all();
 for(const row of rows.results||[]){
  let song:any;try{song=JSON.parse(row.song);}catch{continue;}
  if(song?.provider!=='youtube')continue;
  const age=now-song.verifiedAt;
  if(Number.isSafeInteger(song.verifiedAt)&&age>=0&&age<25*86400000)continue;
  let fresh:SongStatus|undefined;let checked=false;
  if(youtubeId(song.trackId))try{fresh=(await youtubeCatalog(song.trackId,true,secret,fetcher)).find(s=>s.trackId===song.trackId);checked=true;}catch{/* retry on next daily run */}
  if(fresh){await db.prepare('UPDATE synax_music_status SET song=? WHERE user_id=? AND song=?').bind(JSON.stringify(fresh),row.user_id,row.song).run();}
  else if(checked||!Number.isSafeInteger(song.verifiedAt)||age<0||age>=musicMetadataTtl){await db.prepare('DELETE FROM synax_music_status WHERE user_id=? AND song=?').bind(row.user_id,row.song).run();}
 }
}
