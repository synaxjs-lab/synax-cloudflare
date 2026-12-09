import {MusicPicker} from './MusicStatus';
import type {SongStatus} from '../../shared/music-status';
import {Chess} from 'chess.js';
import {chessPieceUrl} from '../../shared/chess-art';
import React,{useEffect,useState,useRef,useCallback} from 'react';
import {motion,useReducedMotion} from 'motion/react';
import {X,Gamepad2,UserRound,Check,RefreshCw,ArrowLeft,MessageCircle} from 'lucide-react';
import {ChessBoard,LudoBoard} from './WorkspaceBoards';
import {clockLeft,makeClock} from '../../shared/chess-clock';
import {DOTS_BOARD_SIZE} from '../../shared/dots-boxes';
import {FriendMatchBoard,DotsBoxesBoard} from './FriendGames';
import {reconcileGames} from '../../shared/game-refresh';
import {normalizeActivity} from '../../shared/personalization';
import {socketService} from '../services/socket';
import {workspace,type Status} from '../services/workspace';
type Section='status'|'games';
const labels:Record<string,string>={chess:'Chess',ludo:'Ludo',ttt:'Tic-tac-toe',connect4:'Connect Four',friendmatch:'Vibe Match',dots:'Dots & Boxes'};
const activities=['','Studying','Working','Busy','Gaming','Listening to music','Taking a break','Sleeping','Away'];

function WorkspaceToolsComponent({section,onClose,chatOpen,onToggleChat,user,mine,partner,onStatus}:{section:Section;onClose:()=>void;chatOpen?:boolean;onToggleChat?:()=>void;user:string;mine:Status;partner:Status;onStatus:(s:Status)=>void}){
 const reduced=useReducedMotion();const [activity,setActivity]=useState(mine.activity),[song,setSong]=useState<SongStatus|null>(mine.song||null),[optimistic,setOptimistic]=useState<any>(null),[now,setNow]=useState(Date.now()),[err,setErr]=useState(''),[busy,setBusy]=useState(false),[kind,setKind]=useState<string|null>(null),[minutes,setMinutes]=useState(10),[offset,setOffset]=useState(0),[games,setGames]=useState<any[]>([]),[loaded,setLoaded]=useState(false);
 const pending=useRef(false),generation=useRef(0),refreshing=useRef(false),refreshQueued=useRef(false),alive=useRef(false);
 const entry=games.find(x=>x.kind===kind),g=entry?.game,side=g?.host===user?0:1,can=g?.phase==='playing'&&g.turn===user;
 const runningClock=section==='games'&&kind==='chess'&&g?.phase==='playing'&&!!g.clock;
 useEffect(()=>{if(!runningClock)return;const tick=()=>{if(!document.hidden)setNow(Date.now());};tick();const timer=window.setInterval(tick,1000);document.addEventListener('visibilitychange',tick);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick);};},[runningClock]);
 useEffect(()=>{const cb=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose();};window.addEventListener('keydown',cb);return()=>window.removeEventListener('keydown',cb);},[onClose]);
 const refresh=useCallback(async()=>{
  if(!alive.current||document.hidden)return;
  if(pending.current||refreshing.current){refreshQueued.current=true;return;}
  refreshing.current=true;refreshQueued.current=false;const epoch=generation.current;
  try{const x=await workspace('games',undefined,undefined,10000);if(alive.current&&!pending.current&&epoch===generation.current){setGames(old=>reconcileGames(old,x.games));if(Number.isFinite(x.serverTime)){const delta=x.serverTime-Date.now();setOffset(old=>Math.abs(delta-old)>250?delta:old);}setLoaded(true);}}
  catch(e){if(alive.current&&epoch===generation.current)setErr((e as Error).message);}
  finally{refreshing.current=false;if(refreshQueued.current&&!pending.current&&alive.current)void refresh();}
 },[]);
 useEffect(()=>{if(section!=='games')return;alive.current=true;let stop=false;let timer:number;const tick=async()=>{if(stop)return;await refresh();if(!stop)timer=window.setTimeout(tick,socketService.isConnected()?12000:5000);};void tick();const off=socketService.on('workspace:game_changed',()=>void refresh());const ready=socketService.on('connection:ready',()=>void refresh());const visible=()=>{if(!document.hidden)void refresh();};document.addEventListener('visibilitychange',visible);return()=>{stop=true;alive.current=false;refreshQueued.current=false;clearTimeout(timer);off();ready();document.removeEventListener('visibilitychange',visible);};},[section,refresh]);
 const save=async(body:any)=>{if(pending.current)return;pending.current=true;setBusy(true);setErr('');try{const r=await workspace('status',body,undefined,body.songId!=null?50000:15000);onStatus(r.mine);if(section==='status')onClose();}catch(e){setErr((e as Error).message);}finally{pending.current=false;setBusy(false);}};
 const act=useCallback(async(body:any)=>{if(pending.current||!kind)return;generation.current++;pending.current=true;setBusy(true);setErr('');try{if(kind==='chess'&&body.type==='move'&&g?.phase==='playing'&&g.turn===user){const local=new Chess(g.fen);const m=local.move({from:body.from,to:body.to,promotion:body.promotion||'q'});setOptimistic({...g,fen:local.fen(),moves:[...g.moves,m.san],lastMove:{from:m.from,to:m.to},turn:g.turn});}let x:any;try{x=await workspace('games',{kind,version:entry?.version||0,...body},undefined,15000);}catch(e){
 if(kind!=='friendmatch'||body.type!=='answer'||!(e instanceof Error)||!e.message.includes('Game changed'))throw e;
 const fresh=await workspace('games',undefined,undefined,10000);
 const latest=fresh.games.find((r:any)=>r.kind===kind);if(!latest||latest.game.quiz?.id!==body.quizId)throw e;
 const q=latest.game.quiz;
 if(q.round===body.round&&!q.complete&&q.rounds[q.round]?.mine===null&&latest.game.phase==='playing')x=await workspace('games',{kind,version:latest.version,...body},undefined,15000);
 else x={...latest,serverTime:fresh.serverTime};
 }setGames(old=>reconcileGames(old,[...old.filter(r=>r.kind!==kind),x]));if(Number.isFinite(x.serverTime))setOffset(x.serverTime-Date.now());}catch(e){setErr((e as Error).message); }finally{setOptimistic(null);pending.current=false;setBusy(false);void refresh();}},[kind,g,user,entry?.version,refresh]);
 const title=section==='games'?'Games corner':'Activity status';
 const full=section!=='status';
 const serverNow=(runningClock?Math.max(now,g?.clock?.startedAt-offset||0):Date.now())+offset;
 const expired=!!(g?.clock&&g.phase==='playing'&&clockLeft(g.clock,g.turn===g.host?0:1,serverNow,g.turn===g.host?0:1)<=0);
 const preview={phase:'preview',host:user,turn:user,winner:null,fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',moves:[],clock:kind==='chess'&&minutes?makeClock(minutes):undefined,die:0,tokens:[[-1,-1,-1,-1],[-1,-1,-1,-1]],board:Array(kind==='connect4'?42:kind==='dots'?DOTS_BOARD_SIZE:9).fill(0)};
 const display=kind==='chess'&&optimistic?optimistic:g||preview;
 const playing=g?.phase==='playing';
 const active=playing&&can&&!expired;
 const descriptions:Record<string,string>={chess:'Classic strategy · Timed or untimed',ludo:'Race your four tokens home',ttt:'Three in a row',connect4:'Four in a row',friendmatch:'Ten fresh questions · compare your choices',dots:'Join dots · claim the most boxes'};

 return <div className={full?'sx-destination-page '+(section==='games'&&chatOpen?'sx-game-chat-open':''):'sx-tools-overlay'} onClick={full?undefined:onClose}><motion.section role={full?'main':'dialog'} aria-modal={full?undefined:true} aria-label={title} className={'sx-tools '+(full?'sx-full-tools sx-full-'+section:'')} onClick={e=>e.stopPropagation()} initial={reduced?false:{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{duration:.18}}>
 <header className="sx-tools-header"><div className="sx-workspace-brand"><img src="/synax-logo.svg" alt="" width="40" height="40"/><div><p className="sx-kicker">SYNAX / {section==='games'?'Play':'Workspace'}</p><h2>{section==='games'&&kind?labels[kind]:title}</h2></div></div><div className="sx-workspace-actions">{section==='games'&&kind&&<button className="sx-tool-button" disabled={busy} onClick={()=>{setKind(null);setErr('');}}><Gamepad2 size={17}/> Games</button>}{section==='games'&&<button className="sx-tool-button" onClick={onToggleChat}><MessageCircle size={17}/> {chatOpen?'Expand':'Chat'}</button>}<button className="sx-tool-button" onClick={onClose} aria-label={full?'Back to chat':'Close'}>{full?<><ArrowLeft size={18}/> Back</>:<X size={20}/>}</button></div></header>
 {err&&<p role="alert" className="sx-tool-error">{err}</p>}
 {section==='status'&&<><p>Choose what your partner sees in the chat header.</p><h3>Current activity</h3><div className="sx-tool-options">{activities.map(x=><button key={x} className={activity===x?'active':''} onClick={()=>setActivity(x)}>{x||'No activity'}</button>)}</div><label className="sx-tool-label">Custom activity (up to 40 characters)<input className="sx-status-input" maxLength={40} value={activity} onChange={e=>setActivity(e.target.value)} placeholder="e.g. Reading"/></label><MusicPicker song={song} onSelect={setSong} busy={busy}/><p className="sx-tool-note">Online / last seen is shown first, then your selected activity after five seconds. Last seen displays hours and minutes only.</p><button className="sx-tool-primary" disabled={busy||normalizeActivity(activity)===null} onClick={()=>save({activity,songId:song?.trackId??null})}><Check size={16}/> {busy?'Saving…':'Save status'}</button></>}
 {section==='games'&&<>
 {!kind?<div className="sx-game-lobby">
  <div className="sx-lobby-title"><div><p className="sx-kicker">PRIVATE PLAY</p><h3>Choose a game</h3><p>One shared game room for the two SYNAX accounts.</p></div><button className="sx-tool-button" onClick={()=>{setErr('');void refresh();}} disabled={busy}><RefreshCw size={15}/> Refresh</button></div>
  {!loaded&&<p role="status">{err?'Unable to load games. Use Refresh to retry.':'Connecting to games…'}</p>}
  <div className="sx-game-cards">{Object.keys(labels).map(k=>{const state=games.find(x=>x.kind===k)?.game;return <button key={k} className={'sx-game-card card-'+k} disabled={busy} onClick={()=>{setKind(k);setErr('');}}><span className="sx-game-card-art">{k==='chess'?<img src={chessPieceUrl('w','n')} alt=""/>:({ludo:'⚄',ttt:'×○',connect4:'●●',friendmatch:'♡♡',dots:'⊞'} as Record<string,string>)[k]}</span><div><strong>{labels[k]}</strong><small>{descriptions[k]}</small></div><span className="sx-game-card-state">{state?.phase==='invite'?'Invitation':state?.phase==='playing'?'Resume match':'Open game'} <span aria-hidden="true">›</span></span></button>;})}</div>
 </div>:<>
 <div className="sx-match-state"><span className={'sx-match-dot '+(playing?'live':'')}/><strong>{!loaded?'Connecting…':playing?(kind==='friendmatch'?'Answer together':expired?'Time expired':can?'Your turn':'Partner’s turn'):g?.phase==='invite'?(g.host===user?'Waiting for partner':'Invitation received'):g?.phase==='ended'?(kind==='friendmatch'?(g.quiz?.complete?'Results ready':'Quiz closed'):g.winner==='draw'?'Draw':g.winner===user?'You won':'Partner won'):'New game'}</strong><button className="sx-tool-button" onClick={()=>{setErr('');void refresh();}} disabled={busy}><RefreshCw size={15}/> Refresh</button></div>
 <div className="sx-match-room">
 <div className="sx-match-board">
 {kind==='chess'&&<ChessBoard game={display} side={g?side:0} can={active} busy={busy} act={act} now={display.clock?serverNow:0}/>}
 {kind==='ludo'&&<LudoBoard game={display} side={g?side:0} can={active} busy={busy} act={act}/>}
 {kind==='friendmatch'&&<FriendMatchBoard game={g} busy={busy} act={act}/>}
 {kind==='dots'&&<DotsBoxesBoard game={display} side={g?side:0} can={active} busy={busy} act={act}/>}
 {(kind==='ttt'||kind==='connect4')&&<div className="sx-casual-board"><div className="sx-chess-player"><strong>Partner</strong></div><div className={'sx-gridgame '+(kind==='connect4'?'connect':'')}>{display.board.map((v:number,i:number)=><button key={i} disabled={!active||busy||(kind==='ttt'&&!!v)||(kind==='connect4'&&!!display.board[i%7])} aria-label={`Cell ${i+1}`} className={'piece-'+v} onClick={()=>act({type:'move',index:kind==='connect4'?i%7:i})}>{v?(kind==='ttt'?(v===1?'×':'○'):'●'):''}</button>)}</div><div className="sx-chess-player"><strong>You</strong></div></div>}
 </div>
 <aside className="sx-match-controls">
 <div className="sx-match-tabs"><span><Gamepad2 size={18}/> Match</span><button onClick={onToggleChat}><MessageCircle size={18}/> Chat</button></div>
 {!loaded?<p role="status">Loading game…</p>:!g||g.phase==='ended'?<>
 <h3>{g?'Play again':'Start a private match'}</h3><p>{descriptions[kind]}</p>
 {kind==='chess'&&<label className="sx-match-time"><span>Time per player</span><select value={minutes} onChange={e=>setMinutes(+e.target.value)}>{[3,5,10,15,30,0].map(m=><option key={m} value={m}>{m===0?'Untimed':m+' min '+(m<=5?'(Blitz)':m<=15?'(Rapid)':'(Classical)')}</option>)}</select></label>}
 <button className="sx-match-start" disabled={busy} onClick={()=>act({type:'invite',...(kind==='chess'?{minutes}:{})})}>{g?'Rematch':'Play with partner'}</button></>:g.phase==='invite'?<>
 <h3>{g.host===user?'Invitation sent':'Challenge from your partner'}</h3>{g.clock&&<p>{g.clock.minutes} minutes per player</p>}
 {g.host===user?<button className="sx-tool-button" disabled={busy} onClick={()=>act({type:'cancel'})}>Cancel invitation</button>:<><button className="sx-match-start" disabled={busy} onClick={()=>act({type:'accept'})}>Accept challenge</button><button className="sx-tool-button" disabled={busy} onClick={()=>act({type:'decline'})}>Decline</button></>}
 </>:<><h3>Match in progress</h3><p>{kind==='friendmatch'?'Both players answer independently.':expired?'The active player has run out of time.':can?'Your move.':'Waiting for your partner.'}</p>{expired&&<button className="sx-match-start" disabled={busy} onClick={()=>act({type:'timeout'})}>Confirm timeout</button>}{kind==='chess'&&!expired&&<div className="sx-draw-offer">{g.drawOffer?(g.drawOffer===user?<p>Draw offered · waiting for partner</p>:<><p>Your partner offered a draw.</p><button className="sx-tool-primary" disabled={busy} onClick={()=>act({type:'acceptDraw'})}>Accept draw</button><button className="sx-tool-button" disabled={busy} onClick={()=>act({type:'declineDraw'})}>Decline</button></>):<button className="sx-tool-button" disabled={busy} onClick={()=>act({type:'offerDraw'})}>Offer draw</button>}</div>}<button className="sx-tool-button" disabled={busy} onClick={()=>{if(confirm(kind==='friendmatch'?'End this quiz?':'Resign this game?'))void act({type:'resign'});}}>{kind==='friendmatch'?'End quiz':'Resign'}</button></>}
 <button className="sx-tool-button" onClick={onToggleChat}><MessageCircle size={17}/> {chatOpen?'Expand game':'Open chat'}</button><p className="sx-tool-note">Private matches only. The server checks turns and moves. No accounts, purchases or external game services.</p>
 </aside></div>
 </>}
 </>}

 </motion.section></div>;
}

export const WorkspaceTools=React.memo(WorkspaceToolsComponent);
