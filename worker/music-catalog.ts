import {catalogSong,type SongStatus} from '../shared/music-status.ts';
export async function musicCatalog(term:string,lookup=false,fetcher:typeof fetch=fetch):Promise<SongStatus[]> {
 const url=new URL(lookup?'https://itunes.apple.com/lookup':'https://itunes.apple.com/search');
 url.search=new URLSearchParams({[lookup?'id':'term']:term,country:'IN',entity:'song',media:'music',explicit:'No',limit:'15'}).toString();
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),8500);
 try{const res=await fetcher(url,{signal:ctrl.signal,redirect:'manual',headers:{Accept:'application/json'}});if(!res.ok)throw new Error('Catalog unavailable');const data=await res.json() as any;return (Array.isArray(data.results)?data.results:[]).map(catalogSong).filter((v:SongStatus|null):v is SongStatus=>!!v).slice(0,15);}finally{clearTimeout(timer);}
}
