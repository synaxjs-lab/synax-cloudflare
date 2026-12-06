// Only catalog identifiers and short display labels are persisted; never audio or arbitrary URLs.
export type SongStatus={trackId:number;albumId:number;title:string;artist:string;album?:string;year?:number;durationMs?:number};
const id=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>0;
const label=(x:unknown)=>typeof x==='string'?Array.from(x.trim()).slice(0,120).join('').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,''):'';
const details=(album:unknown,year:unknown,durationMs:unknown)=>{
 const a=label(album);return {...(a?{album:a}:{}),...(id(year)&&year>=1900&&year<=2100?{year}:{}),...(id(durationMs)&&durationMs<=86400000?{durationMs}:{})};
};
export function catalogSong(x:any):SongStatus|null {
 if(x?.kind!=='song'||x.trackExplicitness!=='notExplicit'&&x.trackExplicitness!=='cleaned'||!id(x.trackId)||!id(x.collectionId))return null;
 const title=label(x.trackName),artist=label(x.artistName);
 return title&&artist?{trackId:x.trackId,albumId:x.collectionId,title,artist,...details(x.collectionName,typeof x.releaseDate==='string'?Number(x.releaseDate.slice(0,4)):undefined,x.trackTimeMillis)}:null;
}
export function storedSong(value:unknown):SongStatus|null {
 if(!value||typeof value!=='object')return null;
 const x=value as SongStatus;
 const title=label(x.title),artist=label(x.artist);
 return id(x.trackId)&&id(x.albumId)&&title&&artist?{trackId:x.trackId,albumId:x.albumId,title,artist,...details(x.album,x.year,x.durationMs)}:null;
}
export function songUrl(song:SongStatus,embed=false){return `https://${embed?'embed.':''}music.apple.com/in/album/${song.albumId}?i=${song.trackId}`;}
export function fiveSecondTime(ms:number){return Number.isFinite(ms)&&ms>0?Math.floor(ms/5000)*5000:0;}
// Relative to the moment this header/status becomes active, not Unix clock boundaries.
export function activitySlot(elapsedMs:number){return Number.isFinite(elapsedMs)&&elapsedMs>=0&&Math.floor(elapsedMs/5000)%2===1;}
export function formatPresenceTime(ms:number){
 if(!Number.isFinite(ms)||ms<=0||!Number.isFinite(new Date(ms).getTime()))return 'Offline';
 return `Last seen ${new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(ms)}`;
}
const normalized=(s:string)=>s.normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ');
export function rankSongs(songs:SongStatus[],term:string){
 const q=normalized(term),seen=new Set<number>();
 // Deduplicate only identical track IDs, not titles (covers/remixes are distinct).
 const unique=songs.filter(s=>{if(seen.has(s.trackId))return false;seen.add(s.trackId);return true;});
 const score=(s:SongStatus)=>{const t=normalized(s.title);return !q?0:t===q?3:t.startsWith(q)?2:t.includes(q)?1:0;};
 return unique.sort((a,b)=>score(b)-score(a)).slice(0,50);
}
export function songDetails(song:SongStatus){
 const duration=song.durationMs?Math.round(song.durationMs/1000):0;
 return [song.album,song.year?String(song.year):'',duration?`${Math.floor(duration/60)}:${String(duration%60).padStart(2,'0')}`:''].filter(Boolean).join(' · ');
}
