// Only catalog identifiers and short display labels are persisted; never audio or arbitrary URLs.
export type SongStatus={trackId:number;albumId:number;title:string;artist:string};
const id=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>0;
const label=(x:unknown)=>typeof x==='string'?Array.from(x.trim()).slice(0,120).join('').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,''):'';
export function catalogSong(x:any):SongStatus|null {
 if(x?.kind!=='song'||x.trackExplicitness!=='notExplicit'&&x.trackExplicitness!=='cleaned'||!id(x.trackId)||!id(x.collectionId))return null;
 const title=label(x.trackName),artist=label(x.artistName);
 return title&&artist?{trackId:x.trackId,albumId:x.collectionId,title,artist}:null;
}
export function storedSong(value:unknown):SongStatus|null {
 if(!value||typeof value!=='object')return null;
 const x=value as SongStatus;
 const title=label(x.title),artist=label(x.artist);
 return id(x.trackId)&&id(x.albumId)&&title&&artist?{trackId:x.trackId,albumId:x.albumId,title,artist}:null;
}
export function songUrl(song:SongStatus,embed=false){return `https://${embed?'embed.':''}music.apple.com/in/album/${song.albumId}?i=${song.trackId}`;}
export function fiveSecondTime(ms:number){return Number.isFinite(ms)&&ms>0?Math.floor(ms/5000)*5000:0;}
export function activitySlot(ms:number){return Math.floor(ms/5000)%2===0;}
