import {catalogSong,rankSongs,type SongStatus} from '../shared/music-status.ts';

// The browser has a longer deadline than these two bounded upstream attempts.
// Retry only transient problems; never retry an explicit rate-limit response.
class CatalogFailure extends Error {
 readonly retryable:boolean;
 constructor(message:string,retryable:boolean){super(message);this.name='CatalogFailure';this.retryable=retryable;}
}
async function attempt(term:string,lookup:boolean,fetcher:typeof fetch,timeoutMs:number):Promise<SongStatus[]> {
 const url=new URL(lookup?'https://itunes.apple.com/lookup':'https://itunes.apple.com/search');
 url.search=new URLSearchParams({[lookup?'id':'term']:term,country:'IN',entity:'song',media:'music',explicit:'No',limit:lookup?'15':'50'}).toString();
 const controller=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;
 // Race the whole request (including parsing) against the deadline. Also abort
 // the origin request to release the connection. No raw abort errors reach UI.
 const work=async()=>{
  const res=await fetcher(url,{signal:controller.signal,redirect:'manual',headers:{Accept:'application/json, text/javascript'}});
  if(res.status===429)throw new CatalogFailure('Music catalog is busy. Please try again in a minute.',false);
  if(!res.ok)throw new CatalogFailure('Music catalog returned an error. Please retry.',res.status>=500||res.status===408);
  const data=await res.json() as any;
  if(!Array.isArray(data?.results))throw new CatalogFailure('Music catalog returned an unexpected response. Please retry.',true);
  return rankSongs(data.results.map(catalogSong).filter((v:SongStatus|null):v is SongStatus=>!!v),lookup?'':term);
 };
 try{return await Promise.race([work(),new Promise<never>((_,reject)=>{timer=setTimeout(()=>{reject(new CatalogFailure('Music catalog took too long to respond. Please retry.',true));controller.abort();},timeoutMs);})]);}
 catch(e){if(e instanceof CatalogFailure)throw e;throw new CatalogFailure('Music catalog connection failed. Please retry.',true);}
 finally{clearTimeout(timer);}
}
export async function musicCatalog(term:string,lookup=false,fetcher:typeof fetch=fetch,deadlines:readonly [number,number]=[15000,18000]):Promise<SongStatus[]> {
 try{return await attempt(term,lookup,fetcher,deadlines[0]);}
 catch(e){if(!(e instanceof CatalogFailure)||!e.retryable)throw e;return await attempt(term,lookup,fetcher,deadlines[1]);}
}
