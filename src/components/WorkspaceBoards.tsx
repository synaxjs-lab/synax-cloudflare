import {chessPieceUrl, chessPieceName, sanPiece, type ChessPieceCode} from '../../shared/chess-art';
import {clockLeft} from '../../shared/chess-clock';
import {legalXiangqi,inXiangqiCheck} from '../../shared/xiangqi';
import {track,safe,tokenPosition,ludoCanMove,ludoFinish,ludoLaneStart} from '../../shared/ludo-layout';
import React,{useMemo,useState,useRef,useLayoutEffect,useEffect} from 'react';
import {Chess} from 'chess.js';
export function ChessBoard({game,side,can,busy,act,now=Date.now()}:{game:any;side:number;can:boolean;busy:boolean;act:(body:any)=>void;now?:number}){
 const [selected,setSelected]=useState(''),[promote,setPromote]=useState<{from:string,to:string}|null>(null);
 const chess=useMemo(()=>new Chess(game.fen),[game.fen]);
 const boardRef=useRef<HTMLDivElement>(null),actRef=useRef(act);actRef.current=act;
 const previous=useRef({fen:game.fen,side,count:game.moves.length});
 const movesKey=JSON.stringify(game.moves);
 const check=useMemo(()=>chess.isCheck(),[chess]);
 const mate=useMemo(()=>chess.isCheckmate(),[chess]);
 useEffect(()=>{for(const color of ['w','b'] as const)for(const type of ['p','n','b','r','q','k'] as const){const img=new Image();img.src=chessPieceUrl(color,type);}},[]);
 useLayoutEffect(()=>{
  const prev=previous.current;previous.current={fen:game.fen,side,count:game.moves.length};
  if(prev.fen===game.fen||prev.side!==side||game.moves.length!==prev.count+1||!game.lastMove||window.matchMedia('(prefers-reduced-motion: reduce)').matches||document.querySelector('[data-motion="off"]'))return;
  const board=boardRef.current;if(!board)return;
  const animate=(from:string,to:string)=>{const a=board.querySelector<HTMLElement>(`[data-square="${from}"]`),b=board.querySelector<HTMLElement>(`[data-square="${to}"]`),p=b?.querySelector<HTMLElement>('.sx-piece');if(!a||!b||!p||!p.animate)return;const x=a.getBoundingClientRect(),y=b.getBoundingClientRect();b.style.zIndex='4';const animation=p.animate([{transform:`translate3d(${x.left-y.left}px,${x.top-y.top}px,0)`},{transform:'translate3d(0,0,0)'}],{duration:150,easing:'cubic-bezier(.2,.75,.25,1)'});animation.onfinish=animation.oncancel=()=>{b.style.zIndex='';};};
  const {from,to}=game.lastMove;animate(from,to);
  if(from[0]==='e'&&Math.abs(from.charCodeAt(0)-to.charCodeAt(0))===2&&chess.get(to)?.type==='k')animate((to[0]==='g'?'h':'a')+to[1],(to[0]==='g'?'f':'d')+to[1]);
 },[game.fen,game.moves.length,game.lastMove?.from,game.lastMove?.to,side,chess]);
 useEffect(()=>{setSelected('');setPromote(null);},[game.fen,side]);
 const captures=useMemo(()=>{const replay=new Chess();const out:{w:string[];b:string[]}={w:[],b:[]};try{for(const san of game.moves){const move=replay.move(san);if(move.captured)out[move.color].push((move.color==='w'?'b':'w')+move.captured);}return out;}catch{return {w:[],b:[]};}},[movesKey]);
 const captured=(ours:boolean)=>{const pieces=captures[(ours?side:1-side)===0?'w':'b'];return pieces.length>0?<div className="sx-captured-pieces" aria-label="Captured pieces">{pieces.map((p,i)=><img key={i} src={chessPieceUrl(p[0] as 'w'|'b',p[1] as ChessPieceCode)} alt={(p[0]==='w'?'White ':'Black ')+chessPieceName[p[1] as ChessPieceCode]}/>)}<small>{pieces.length} captured</small></div>:null;};
 const board=useMemo(()=>{const b=chess.board().flat();return side===1?b.reverse():b;},[chess,side]);
 const color=side===0?'w':'b';
 const selectedMoves=useMemo(()=>selected&&can?chess.moves({square:selected as any,verbose:true}):[],[selected,can,chess]);
 const targets=useMemo(()=>new Set(selectedMoves.map(m=>m.to)),[selectedMoves]);
 const tryMove=(from:string,to:string)=>{if(!can||busy||promote)return;const moves=(from===selected?selectedMoves:chess.moves({square:from as any,verbose:true})).filter(m=>m.to===to);if(!moves.length)return;if(moves.some(m=>m.promotion)){setPromote({from,to});return;}setSelected('');actRef.current({type:'move',from,to});};
 const click=(sq:string,piece:any)=>{if(!can||busy||promote)return;if(targets.has(sq as any)){tryMove(selected,sq);return;}setSelected(piece?.color===color?sq===selected?'':sq:'');};
 const timeLabel=(s:number)=>{if(!game.clock)return '—';const running=game.phase==='playing'?(game.turn===game.host?0:1):-1;const secs=Math.ceil(clockLeft(game.clock,s,now,running)/1000);return `${Math.floor(secs/60).toString().padStart(2,'0')}:${(secs%60).toString().padStart(2,'0')}`;};
 const player=(ours:boolean)=><div className="sx-chess-player"><span className={'sx-player-avatar '+((ours?side:1-side)===0?'white':'black')}><img src={chessPieceUrl((ours?side:1-side)===0?'w':'b','k')} alt=""/></span><div><strong>{ours?'You':'Sopie · Partner'}</strong><small>{(ours?side:1-side)===0?'White':'Black'}{game.phase==='playing'&&((game.turn===game.host?0:1)===(ours?side:1-side))?' · To move':''}</small></div>{game.phase==='playing'&&((game.turn===game.host?0:1)===(ours?side:1-side))&&<span className="sx-running-dot"/>}<span className={'sx-chess-clock '+(game.phase==='playing'&&((game.turn===game.host?0:1)===(ours?side:1-side))?'active':'')}>{timeLabel(ours?side:1-side)}</span></div>;
 const boardView=useMemo(()=>(<div ref={boardRef} className="sx-chessboard" aria-label="Chess board">{board.map((piece,i)=>{
  const j=side===1?63-i:i,sq='abcdefgh'[j%8]+(8-Math.floor(j/8)),last=game.lastMove?.from===sq||game.lastMove?.to===sq,legal=targets.has(sq as any),inCheck=check&&piece?.type==='k'&&piece.color===chess.turn();
  return <button key={sq} data-square={sq} type="button" className={((Math.floor(j/8)+j%8)%2?'dark':'light')+(selected===sq?' selected':'')+(last?' last':'')+(legal?(piece?' capture':' legal'):'')+(inCheck?' in-check':'')} aria-label={sq+(piece?' '+(piece.color==='w'?'white':'black')+' '+chessPieceName[piece.type]:'')} disabled={!can||busy||!!promote} onClick={()=>click(sq,piece)} onDragOver={e=>{if(can)e.preventDefault();}} onDrop={e=>{e.preventDefault();const from=e.dataTransfer.getData('text/plain');if(/^[a-h][1-8]$/.test(from))tryMove(from,sq);}}>
  {piece&&<span draggable={can&&!busy&&piece.color===color} onDragStart={e=>{if(!can||piece.color!==color){e.preventDefault();return;}setSelected(sq);e.dataTransfer.setData('text/plain',sq);e.dataTransfer.effectAllowed='move';}} className={'sx-piece '+(piece.color==='w'?'white-piece':'black-piece')}><img draggable={false} src={chessPieceUrl(piece.color,piece.type)} alt=""/></span>}
  {i%8===0&&<small className="rank">{sq[1]}</small>}{i>=56&&<small className="file">{sq[0]}</small>}
  </button>;})}</div>),[board,chess,side,selected,targets,check,can,busy,promote,game.lastMove?.from,game.lastMove?.to]);
 const moveHistory=useMemo(()=>(<div className="sx-move-list">{Array.from({length:Math.ceil(game.moves.length/2)},(_,i)=><div key={i}><span>{i+1}.</span>{(['w','b'] as const).map((c,j)=>{const move=game.moves[i*2+j];return <b className="sx-san-move" key={c}>{move?<><img src={chessPieceUrl(c,sanPiece(move))} alt=""/><span>{move}</span></>:'—'}</b>;})}</div>)}{!game.moves.length&&<p className="sx-tool-note">Moves appear here as you play.</p>}</div>),[movesKey]);
 return <div className="sx-chess-layout"><div className="sx-board-column">{player(false)}{captured(false)}{boardView}{player(true)}{captured(true)}
  {promote&&<div className="sx-promotion"><strong>Choose promotion</strong><div className="sx-tool-options">{['q','r','b','n'].map(piece=><button key={piece} onClick={()=>{const move=promote;setPromote(null);setSelected('');act({type:'move',...move,promotion:piece});}}><img className="sx-promote-piece" src={chessPieceUrl(color,piece as ChessPieceCode)} alt={chessPieceName[piece as ChessPieceCode]}/></button>)}<button onClick={()=>setPromote(null)}>Cancel</button></div></div>}
 </div><aside className="sx-game-sidebar"><div className="sx-game-sidebar-head"><h3>Move history</h3><span>{mate?'Checkmate':check?'Check':game.phase==='ended'?'Finished':game.phase==='playing'?'Live match':'Board preview'}</span></div>{moveHistory}<p className="sx-tool-note">Tap a piece and destination on mobile, or drag and drop on desktop. Legal moves are marked.</p></aside></div>;
}
const ludoColors=['#db3748','#14a66d','#eab82e','#258cce'];
const ludoStarts=[0,13,26,39];
const LudoArtwork=React.memo(function LudoArtwork(){
 return <svg className="sx-ludo-art" viewBox="0 0 150 150" aria-hidden="true">
 <rect width="150" height="150" fill="#fffdf5"/>
 {[[0,0,0],[90,0,1],[90,90,2],[0,90,3]].map(([x,y,k])=><g key={k}>
 <rect x={x} y={y} width="60" height="60" fill={ludoColors[k]} stroke="#374151" strokeWidth=".6"/>
 <rect x={x+8} y={y+8} width="44" height="44" rx="5" fill="#fffdf5" stroke="#374151" strokeWidth=".5"/>
 {[20,40].flatMap(c=>[20,40].map(r=><circle key={c+'-'+r} cx={x+c} cy={y+r} r="7" fill={ludoColors[k]} fillOpacity={k%2?.11:.22} stroke={ludoColors[k]} strokeWidth="1.2"/>))}
 {k%2===1&&<text x={x+30} y={y+31.4} textAnchor="middle" fill="#677680" fontSize="4">INACTIVE</text>}
 </g>)}
 {track.map(([r,c],i)=>{const k=ludoStarts.indexOf(i);return <g key={i}><rect x={c*10} y={r*10} width="10" height="10" fill={k>=0?ludoColors[k]:'#fffdf5'} stroke="#65717c" strokeWidth=".45"/>{safe.includes(i)&&<text x={c*10+5} y={r*10+7.6} textAnchor="middle" fontSize="7" fill={k>=0?'white':'#718091'}>{k>=0?'➜':'★'}</text>}</g>})}
 {[0,1,2,3].flatMap(k=>Array.from({length:5},(_,i)=>{const n=i+1;const [r,c]=k===0?[7,n]:k===1?[n,7]:k===2?[7,14-n]:[14-n,7];return <rect key={k+'-'+i} x={c*10} y={r*10} width="10" height="10" fill={ludoColors[k]} stroke="#64717a" strokeWidth=".45"/>}))}
 <g stroke="#374151" strokeWidth=".4"><path d="M60 60L75 75 60 90Z" fill={ludoColors[0]}/><path d="M60 60L90 60 75 75Z" fill={ludoColors[1]}/><path d="M90 60L90 90 75 75Z" fill={ludoColors[2]}/><path d="M60 90L90 90 75 75Z" fill={ludoColors[3]}/></g>
 <circle cx="75" cy="75" r="3.4" fill="white" fillOpacity=".9"/>
 </svg>;
});
export function LudoBoard({game,side,can,busy,act}:{game:any;side:number;can:boolean;busy:boolean;act:(body:any)=>void}){
 const finish=ludoFinish(game.ludoVersion),lane=ludoLaneStart(game.ludoVersion);
 const valid=(s:number,v:number)=>s===side&&can&&!busy&&game.phase==='playing'&&ludoCanMove(v,game.die,game.ludoVersion);
 const tokens=game.tokens.flatMap((xs:number[],s:number)=>xs.map((v,i)=>({s,i,v,pos:tokenPosition(s,i,v,game.ludoVersion)})));
 const count=(s:number)=>game.tokens[s].filter((v:number)=>v===finish).length;
 const label=(v:number)=>v<0?'In yard':v===finish?'Home':v>=lane?'Home stretch':'On track';
 const die=game.die||game.lastDie||0;
 return <div className="sx-chess-layout sx-ludo-layout sx-ludo-classic"><div className="sx-board-column">
 <div className="sx-ludo-playerline">{[0,1].map(s=><div key={s} className={'sx-ludo-score side-'+s+(game.turn===(s===0?game.host:game.host==='person_1'?'person_2':'person_1')&&game.phase==='playing'?' active':'')}><img src={'/ludo/'+(s===0?'red':'yellow')+'.svg'} alt=""/><span><strong>{s===side?'You':'Partner'}</strong><small>{s===0?'Red':'Yellow'} · {count(s)}/4 home</small></span></div>)}</div>
 <div className="sx-ludo-board sx-ludo-classic-board" aria-label="Classic two-player Ludo board">
 <LudoArtwork/>
 {tokens.map(({s,i,v,pos})=>{const pile=tokens.filter(t=>t.pos[0]===pos[0]&&t.pos[1]===pos[1]),order=pile.findIndex(t=>t.s===s&&t.i===i);const spread=pile.length>1?Math.min(2.3,5/pile.length):0;
 return <button type="button" key={s+'-'+i} aria-label={`${s===side?'Your':'Partner'} token ${i+1}, ${label(v)}`} className={'sx-ludo-pawn side-'+s+(valid(s,v)?' movable':'')+(v===finish?' finished':'')} disabled={!valid(s,v)} style={{top:`${(pos[0]+.5)/15*100+(order-(pile.length-1)/2)*spread*.5}%`,left:`${(pos[1]+.5)/15*100+(order-(pile.length-1)/2)*spread}%`,width:pile.length>1?'4.9%':undefined}} onClick={()=>act({type:'move',index:i})}><img src={'/ludo/'+(s===0?'red':'yellow')+'.svg'} alt="" draggable={false}/></button>})}
 </div></div><aside className="sx-game-sidebar sx-ludo-controls">
 <h3>{game.phase==='ended'?'Match finished':can?(game.die?'Choose a glowing token':'Your turn · Roll the dice'):'Partner’s turn'}</h3>
 <div className={'sx-ludo-die'+(busy?' rolling':'')} aria-label={die?'Dice '+die:'Dice not rolled'}>{die?['','⚀','⚁','⚂','⚃','⚄','⚅'][die]:'–'}</div>
 <button className="sx-tool-primary" disabled={!can||busy||!!game.die||game.phase!=='playing'} onClick={()=>act({type:'roll'})}>Roll dice</button>
 <div className="sx-ludo-token-options">{game.tokens[side].map((v:number,i:number)=><button key={i} disabled={!valid(side,v)} onClick={()=>act({type:'move',index:i})}><img src={'/ludo/'+(side===0?'red':'yellow')+'.svg'} alt=""/><span><strong>Token {i+1}</strong><small>{label(v)}</small></span></button>)}</div>
 <p className="sx-tool-note">Six to leave the yard. Stars and entry squares are safe. Exact roll to finish. {game.ludoVersion===2?'Six, capture or reaching home grants another roll; third consecutive six ends the turn.':'Six or capture grants another roll.'} First to bring all four tokens home wins. No blockades in this two-player variant.</p></aside></div>;
}

const xqNames:Record<string,string>={'1':'帥','2':'仕','3':'相','4':'馬','5':'車','6':'炮','7':'兵','-1':'將','-2':'士','-3':'象','-4':'馬','-5':'車','-6':'砲','-7':'卒'};
export function XiangqiBoard({game,side,can,busy,act}:{game:any;side:number;can:boolean;busy:boolean;act:(body:any)=>void}){
 const [selected,setSelected]=useState(-1),s=side===0?1:-1;
 const board:number[]=game.board;
 const targets=selected>=0&&can?board.map((_,i)=>legalXiangqi(board,selected,i,s)):Array(90).fill(false);
 const click=(i:number)=>{if(!can||busy)return;if(targets[i]){act({type:'move',from:selected,to:i});setSelected(-1);}else setSelected(Math.sign(board[i])===s?i===selected?-1:i:-1);};
 return <div className="sx-chess-layout sx-xq-layout"><div className="sx-board-column"><div className="sx-chess-player"><strong>Partner · {side===0?'Black':'Red'}</strong></div><div className="sx-xq-board" aria-label="Chinese chess board">
 <svg viewBox="0 0 900 1000" aria-hidden="true" className="sx-xq-lines"><g stroke="#79502b" strokeWidth="3" fill="none">{Array.from({length:10},(_,i)=><path key={'r'+i} d={'M50 '+(50+i*100)+'H850'}/>)}{Array.from({length:9},(_,i)=><path key={'c'+i} d={i===0||i===8?'M'+(50+i*100)+' 50V950':'M'+(50+i*100)+' 50V450 M'+(50+i*100)+' 550V950'}/>)}<path d="M350 50L550 250M550 50L350 250M350 750L550 950M550 750L350 950"/></g><text x="450" y="521" textAnchor="middle" fill="#79502b" fontSize="38" letterSpacing="18">楚河　漢界</text></svg>
 {Array.from({length:90},(_,j)=>{const i=side===1?89-j:j,p=board[i];return <button key={i} type="button" disabled={!can||busy} aria-label={`Row ${Math.floor(i/9)+1}, column ${i%9+1}${p?' '+xqNames[p]:''}`} className={(selected===i?'selected ':'')+(targets[i]?'target ':'')} onClick={()=>click(i)}>{p!==0&&<span className={p>0?'red':'black'}>{xqNames[p]}</span>}</button>;})}
 </div><div className="sx-chess-player"><strong>You · {side===0?'Red':'Black'}</strong></div></div><aside className="sx-game-sidebar"><h3>Chinese chess</h3><p>{game.phase==='playing'&&inXiangqiCheck(board,game.turn===game.host?1:-1)?'General in check':can?'Your turn':'Partner’s turn'}</p><p className="sx-tool-note">Tap a piece then a marked intersection. Includes horse blocking, cannon screens, river and palace restrictions, and general safety. Casual rules: no tournament perpetual-check adjudication.</p><div className="sx-move-list">{game.moves.slice(-24).map((m:string,i:number)=><p key={i}>{m}</p>)}</div></aside></div>;
}
