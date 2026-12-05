import {track,safe,tokenPosition} from '../../shared/ludo-layout';
import React,{useMemo,useState} from 'react';
import {Chess} from 'chess.js';
const pieces:Record<string,string>={wk:'♔',wq:'♕',wr:'♖',wb:'♗',wn:'♘',wp:'♙',bk:'♚',bq:'♛',br:'♜',bb:'♝',bn:'♞',bp:'♟︎'};
export function ChessBoard({game,side,can,busy,act}:{game:any;side:number;can:boolean;busy:boolean;act:(body:any)=>void}){
 const [selected,setSelected]=useState(''),[promote,setPromote]=useState<{from:string,to:string}|null>(null);
 const chess=useMemo(()=>new Chess(game.fen),[game.fen]);
 const board=chess.board().flat();if(side===1)board.reverse();
 const color=side===0?'w':'b';
 const selectedMoves=selected&&can?chess.moves({square:selected as any,verbose:true}):[];
 const tryMove=(from:string,to:string)=>{if(!can||busy||promote)return;const moves=chess.moves({square:from as any,verbose:true}).filter(m=>m.to===to);if(!moves.length)return;if(moves.some(m=>m.promotion)){setPromote({from,to});return;}setSelected('');act({type:'move',from,to});};
 const click=(sq:string,piece:any)=>{if(!can||busy||promote)return;if(selectedMoves.some(m=>m.to===sq)){tryMove(selected,sq);return;}setSelected(piece?.color===color?sq===selected?'':sq:'');};
 const player=(ours:boolean)=><div className="sx-chess-player"><span className={'sx-player-avatar '+((ours?side:1-side)===0?'white':'black')}>{(ours?side:1-side)===0?'♔':'♚'}</span><div><strong>{ours?'You':'Sopie · Partner'}</strong><small>{(ours?side:1-side)===0?'White':'Black'}{game.phase==='playing'&&((ours&&can)||(!ours&&!can))?' · To move':''}</small></div>{game.phase==='playing'&&((ours&&can)||(!ours&&!can))&&<span className="sx-running-dot"/>}</div>;
 return <div className="sx-chess-layout"><div className="sx-board-column">{player(false)}<div className="sx-chessboard" aria-label="Chess board">{board.map((piece,i)=>{
  const j=side===1?63-i:i,sq='abcdefgh'[j%8]+(8-Math.floor(j/8)),last=game.lastMove?.from===sq||game.lastMove?.to===sq,legal=selectedMoves.some(m=>m.to===sq),check=chess.isCheck()&&piece?.type==='k'&&piece.color===chess.turn();
  return <button key={sq} type="button" className={((Math.floor(j/8)+j%8)%2?'dark':'light')+(selected===sq?' selected':'')+(last?' last':'')+(legal?(piece?' capture':' legal'):'')+(check?' in-check':'')} aria-label={sq+(piece?' '+(piece.color==='w'?'white':'black')+' '+piece.type:'')} disabled={!can||busy||!!promote} onClick={()=>click(sq,piece)} onDragOver={e=>{if(can)e.preventDefault();}} onDrop={e=>{e.preventDefault();const from=e.dataTransfer.getData('text/plain');if(/^[a-h][1-8]$/.test(from))tryMove(from,sq);}}>
  {piece&&<span draggable={can&&!busy&&piece.color===color} onDragStart={e=>{if(!can||piece.color!==color){e.preventDefault();return;}setSelected(sq);e.dataTransfer.setData('text/plain',sq);e.dataTransfer.effectAllowed='move';}} className={piece.color==='w'?'white-piece':'black-piece'}>{pieces[piece.color+piece.type]}</span>}
  {i%8===0&&<small className="rank">{sq[1]}</small>}{i>=56&&<small className="file">{sq[0]}</small>}
  </button>;})}</div>{player(true)}
  {promote&&<div className="sx-promotion"><strong>Choose promotion</strong><div className="sx-tool-options">{['q','r','b','n'].map(piece=><button key={piece} onClick={()=>{const move=promote;setPromote(null);setSelected('');act({type:'move',...move,promotion:piece});}}>{pieces[color+piece]}</button>)}<button onClick={()=>setPromote(null)}>Cancel</button></div></div>}
 </div><aside className="sx-game-sidebar"><div className="sx-game-sidebar-head"><h3>Move history</h3><span>{chess.isCheckmate()?'Checkmate':chess.isCheck()?'Check':game.phase==='ended'?'Finished':'Live match'}</span></div><div className="sx-move-list">{Array.from({length:Math.ceil(game.moves.length/2)},(_,i)=><div key={i}><span>{i+1}.</span><b>{game.moves[i*2]}</b><b>{game.moves[i*2+1]||'—'}</b></div>)}{!game.moves.length&&<p className="sx-tool-note">Moves appear here as you play.</p>}</div><p className="sx-tool-note">Tap a piece and destination on mobile, or drag and drop on desktop. Legal moves are marked.</p></aside></div>;
}
export function LudoBoard({game,side,can,busy,act}:{game:any;side:number;can:boolean;busy:boolean;act:(body:any)=>void}){
 const valid=(s:number,v:number)=>s===side&&can&&!busy&&!!game.die&&(v===-1?game.die===6:v<57&&v+game.die<=57);
 const tokens=game.tokens.flatMap((xs:number[],s:number)=>xs.map((v,i)=>({s,i,v,pos:tokenPosition(s,i,v)})));
 return <div className="sx-chess-layout sx-ludo-layout"><div className="sx-board-column"><div className="sx-ludo-board" aria-label="Two-player Ludo board">
 {Array.from({length:225},(_,i)=>{const r=Math.floor(i/15),c=i%15,t=track.findIndex(([y,x])=>r===y&&c===x),lane=r===7&&c>=1&&c<=6?0:r===7&&c>=8&&c<=13?1:-1;
 const bg=r<6&&c<6?'base-a':r>=9&&c>=9?'base-b':r<6&&c>=9||r>=9&&c<6?'neutral':t>=0?'track':lane===0?'lane-a':lane===1?'lane-b':r===7&&c===7?'center':'neutral';
 return <div key={i} style={{gridRow:r+1,gridColumn:c+1}} className={'sx-ludo-cell '+bg+(safe.includes(t)?' safe':'')}>{safe.includes(t)?'✦':r===7&&c===7?'◆':''}</div>;})}
 {tokens.map(({s,i,v,pos})=><button key={s+'-'+i} aria-label={`${s===side?'Your':'Partner'} token ${i+1}, ${v<0?'base':v===57?'home':v}`} className={'sx-ludo-token side-'+s+(valid(s,v)?' movable':'')} disabled={!valid(s,v)} style={{gridRow:pos[0]+1,gridColumn:pos[1]+1,transform:`translate(${(i%2-.5)*18}%,${(Math.floor(i/2)-.5)*18}%)`}} onClick={()=>act({type:'move',index:i})}>{i+1}</button>)}
 </div></div><aside className="sx-game-sidebar"><h3>Dice & tokens</h3><div className="sx-dice" aria-label={'Dice '+(game.die||'not rolled')}>{game.die?['','⚀','⚁','⚂','⚃','⚄','⚅'][game.die]:'⚄'}</div><button className="sx-tool-primary" disabled={!can||busy||!!game.die||game.phase!=='playing'} onClick={()=>act({type:'roll'})}>Roll dice</button>{game.tokens.map((xs:number[],s:number)=><div key={s}><h3>{s===side?'Your tokens':'Partner tokens'}</h3><div className="sx-tool-options">{xs.map((v,i)=><button key={i} disabled={!valid(s,v)} onClick={()=>act({type:'move',index:i})}>{i+1} · {v<0?'Base':v===57?'Home':v>=52?'Home lane':v+1}</button>)}</div></div>)}<p className="sx-tool-note">Roll six to leave base. Captures grant another turn; safe squares protect tokens. Exact roll to finish. Simplified two-player rules, no blockades.</p></aside></div>;
}
