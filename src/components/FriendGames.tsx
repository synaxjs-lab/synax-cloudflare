import React,{useState} from 'react';
import {dotsScore,EDGE_COUNT} from '../../shared/dots-boxes';
type Round={prompt:string;options:string[];mine:number|null;partner:number|null;partnerAnswered:boolean;revealed:boolean};
type View={id:string;round:number;total:number;complete:boolean;completed:number;matches:number;rounds:Round[]};
export function FriendMatchBoard({game,busy,act}:{game:any;busy:boolean;act:(a:any)=>void}){
 const q:View|undefined=game?.quiz;
 const [selected,setSelected]=useState<{id:string;round:number;choice:number}|null>(null);
 const [review,setReview]=useState(false);
 if(!q||game.phase==='invite')return <div className="sx-friend-panel"><div className="sx-friend-mark">♡ ♡</div><h3>Vibe Match</h3><p>Answer ten fresh questions about crushes, romantic preferences, playful banter and quirky humor. 1,500 questions in the shared deck. No repeated question IDs until the deck is exhausted.</p><p>No right or wrong answers. Different choices are just as welcome as matches.</p></div>;
 const r=q.rounds[q.round], choice=selected?.id===q.id&&selected.round===q.round?selected.choice:null;
 const last=q.completed>0?q.rounds[q.completed-1]:null;
 return <div className="sx-friend-panel">
 <div className="sx-friend-top"><span>Vibe Match</span><span>{q.completed}/{q.total} answered together</span></div>
 <progress max={q.total} value={q.completed} aria-label="Quiz progress"/>
 {game.phase==='ended'?<><h3>{q.complete?'Your vibe match':'Quiz ended early'}</h3><div className="sx-friend-score">{q.completed?Math.round(q.matches/q.completed*100)+'%':'—'}</div><p>{q.matches} matching answers out of {q.completed} completed questions.</p><p>Just a fun comparison of answers — not a measure of feelings or compatibility.</p></>:<>
 {last?.revealed&&<div className="sx-friend-reveal"><strong>{last.mine===last.partner?'You matched!':'Different choices!'}</strong><small>{last.prompt}</small><span>You: {last.options[last.mine!]}</span><span>Partner: {last.options[last.partner!]}</span></div>}
 <p className="sx-kicker">QUESTION {q.round+1} OF {q.total}</p><h3>{r.prompt}</h3>
 <div className="sx-friend-options">{r.options.map((o,i)=><button key={i} type="button" disabled={busy||r.mine!==null} aria-pressed={(r.mine??choice)===i} className={(r.mine??choice)===i?'selected':''} onClick={()=>setSelected({id:q.id,round:q.round,choice:i})}>{o}</button>)}</div>
 <p role="status">{r.mine!==null?'Answer locked. Waiting for your partner.':r.partnerAnswered?'Partner is ready. Choose your answer.':'Answers stay hidden until both submit.'}</p>
 <button type="button" className="sx-tool-primary" disabled={busy||choice===null||r.mine!==null} onClick={()=>act({type:'answer',quizId:q.id,round:q.round,choice})}>{busy?'Submitting…':r.mine!==null?'Answer submitted':'Lock answer'}</button></>}
 {q.completed>0&&<><button className="sx-tool-button" onClick={()=>setReview(!review)}>{review?'Hide':'Review'} completed answers</button>{review&&<div className="sx-friend-history">{q.rounds.filter(a=>a.revealed).map((a,i)=><div key={i} className="sx-friend-reveal"><strong>{i+1}. {a.prompt} · {a.mine===a.partner?'Match':'Different'}</strong><span>You: {a.options[a.mine!]}</span><span>Partner: {a.options[a.partner!]}</span></div>)}</div>}</>}
 </div>;
}
export function DotsBoxesBoard({game,side,can,busy,act}:{game:any;side:number;can:boolean;busy:boolean;act:(a:any)=>void}){
 const board:number[]=game.board;
 const mine=side+1,other=2-side;
 return <div className="sx-dots-wrap"><div className="sx-friend-top"><strong>Dots &amp; Boxes</strong><span>Draw a line · complete a box</span></div>
 <div className="sx-dots-scores"><div className={'sx-dots-score owner-'+mine}><span>You</span><strong>{dotsScore(board,mine)}</strong></div><div className={'sx-dots-score owner-'+other}><span>Partner</span><strong>{dotsScore(board,other)}</strong></div></div>
 <div className="sx-dots-board" role="group" aria-label="Four by four dots and boxes board">
 {Array.from({length:49},(_,i)=>{const r=Math.floor(i/7),c=i%7;
  if(r%2===0&&c%2===0)return <div key={i} className="sx-dots-node" aria-hidden="true"><i/></div>;
  if(r%2===1&&c%2===1){const v=board[EDGE_COUNT+Math.floor(r/2)*3+Math.floor(c/2)];return <div key={i} className={'sx-dots-box owner-'+v} aria-label={v?(v===mine?'Your box':'Partner box'):'Empty box'}>{v?(v===mine?'You':'Other'):''}</div>;}
  const horizontal=r%2===0,edge=horizontal?(r/2)*3+Math.floor(c/2):12+Math.floor(r/2)*4+c/2,v=board[edge];
  return <button key={i} type="button" disabled={!can||busy||!!v} className={'sx-dots-edge '+(horizontal?'horizontal':'vertical')+' owner-'+v} aria-label={`${horizontal?'Horizontal':'Vertical'} line ${edge+1}${v?' drawn':''}`} onClick={()=>act({type:'move',index:edge})}><i/></button>;
 })}</div><p role="status">{game.phase==='ended'?(game.winner==='draw'?'Draw': 'Game over'):can?'Your turn — complete a box for another turn':game.phase==='playing'?'Waiting for partner':'Start a match to play'}</p><p>Take turns drawing lines between adjacent dots. Close a square to claim it and play again. Most boxes wins.</p></div>;
}
