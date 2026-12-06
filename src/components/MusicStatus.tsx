import React,{useRef,useState,useEffect} from 'react';
import {Music2,Search,X,Check,RefreshCw} from 'lucide-react';
import {workspace} from '../services/workspace';
import {songUrl,songDetails,type SongStatus} from '../../shared/music-status';
export function MusicPicker({song,onSelect,busy}:{song:SongStatus|null;onSelect:(song:SongStatus|null)=>void;busy:boolean}){
 const [query,setQuery]=useState(''),[songs,setSongs]=useState<SongStatus[]>([]),[loading,setLoading]=useState(false),[error,setError]=useState(''),[searched,setSearched]=useState(false);
 const ctrl=useRef<AbortController|null>(null);
 useEffect(()=>()=>{ctrl.current?.abort();ctrl.current=null;},[]);
 function updateQuery(value:string){ctrl.current?.abort();ctrl.current=null;setQuery(value);setSongs([]);setError('');setLoading(false);setSearched(false);}
 async function search(){
  const term=query.trim();if(term.length<2||ctrl.current||busy)return;
  const c=new AbortController();ctrl.current=c;setLoading(true);setError('');setSearched(false);setSongs([]);
  try{const r=await workspace('music/search?q='+encodeURIComponent(term),undefined,c.signal,50000);if(ctrl.current===c&&!c.signal.aborted){setSongs(Array.isArray(r.songs)?r.songs:[]);setSearched(true);}}
  catch(e){if(ctrl.current===c&&!c.signal.aborted)setError(e instanceof Error?e.message:'Music search failed. Please retry.');}
  finally{if(ctrl.current===c){ctrl.current=null;setLoading(false);}}
 }
 return <section className="sx-music-picker">
  <h3><Music2 size={17}/> Song on your profile</h3><p className="sx-tool-note">Search by song title or artist. Choose the original, cover, remix or other available version from YouTube.</p>
  {song&&<div className="sx-song-selected"><Music2 size={20}/><span><strong>{song.title}</strong><small>{song.artist}</small>{songDetails(song)&&<small>{songDetails(song)}</small>}</span><button type="button" disabled={busy} className="sx-tool-button" onClick={()=>onSelect(null)} aria-label="Remove song"><X size={16}/></button></div>}
  <form className="sx-music-search" role="search" onSubmit={e=>{e.preventDefault();void search();}}>
   <input type="search" enterKeyHint="search" autoComplete="off" aria-label="Search songs" className="sx-status-input" value={query} maxLength={100} placeholder="Song title or artist" onChange={e=>updateQuery(e.target.value)}/>
   <button type="submit" className="sx-tool-button" disabled={loading||busy||query.trim().length<2}><Search size={17}/> {loading?'Searching…':'Search'}</button>
  </form>
  {loading&&<p role="status" className="sx-tool-note">Searching YouTube for music…</p>}
  {error&&<div role="alert" className="sx-tool-error sx-music-error"><span>{error}</span><button type="button" className="sx-tool-button" onClick={()=>void search()} disabled={loading||busy||query.trim().length<2}><RefreshCw size={16}/> Retry</button></div>}
  {searched&&<p role="status" className="sx-tool-note">{songs.length?`${songs.length} available tracks · Choose a version`:'No available results. Try a different title or artist.'}</p>}
  <div className="sx-song-results" aria-label="Song versions">{songs.map(s=><button type="button" disabled={busy} aria-pressed={song?.trackId===s.trackId} className={'sx-song-result '+(song?.trackId===s.trackId?'active':'')} key={s.trackId} onClick={()=>onSelect(s)}><Music2 size={18}/><span><strong>{s.title}</strong><small>{s.artist}</small>{songDetails(s)&&<small className="sx-song-details">{songDetails(s)}</small>}</span><b>{song?.trackId===s.trackId?<><Check size={14}/> Selected</>:'Select'}</b></button>)}</div>
 </section>;
}
export function MusicPlayer({song,onClose}:{song:SongStatus;onClose:()=>void}){
 const yt=song.provider==='youtube',provider=yt?'YouTube':'Apple Music';
 useEffect(()=>{const fn=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose();};window.addEventListener('keydown',fn);return()=>window.removeEventListener('keydown',fn);},[onClose]);
 return <div className="sx-tools-overlay" onClick={onClose}><section className="sx-tools sx-music-player" role="dialog" aria-modal="true" aria-label="Shared song" onClick={e=>e.stopPropagation()}><header className="sx-tools-header"><div><p className="sx-kicker">SYNAX / MUSIC</p><h2>Shared song</h2></div><button type="button" className="sx-tool-button" onClick={onClose} aria-label="Close player"><X size={20}/></button></header><div className="sx-song-selected"><Music2 size={24}/><span><strong>{song.title}</strong><small>{song.artist}</small>{songDetails(song)&&<small>{songDetails(song)}</small>}</span></div><iframe key={song.trackId} className={yt?"sx-youtube-player":undefined} src={songUrl(song,true)} title={`${provider} player`} allow="encrypted-media; fullscreen; picture-in-picture" allowFullScreen referrerPolicy={yt?"strict-origin-when-cross-origin":"no-referrer"} width="100%" height={yt?250:175} sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms"/><a className="sx-tool-button" href={songUrl(song)} target="_blank" rel="noopener noreferrer">Open on {provider} ↗</a><p className="sx-tool-note">Playback is provided by {provider}. {yt?"Video availability, ads and regional restrictions are controlled by YouTube.":"Preview and full-song availability depend on the track, region and account."} Closing this window stops playback.</p></section></div>;
}
