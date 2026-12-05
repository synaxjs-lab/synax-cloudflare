import {ludoCanMove,ludoFinish,ludoTrackIndex,safe} from '../shared/ludo-layout.ts';
import {initialXiangqi,legalXiangqi,hasXiangqiMove} from '../shared/xiangqi.ts';
export type Player = 'person_1'|'person_2';
export type Kind = 'chess'|'ludo'|'ttt'|'connect4'|'xiangqi';
export const kinds: Kind[] = ['chess','ludo','ttt','connect4','xiangqi'];
export const opponent = (p: Player): Player => p === 'person_1' ? 'person_2' : 'person_1';
export type Game = {kind:Kind; phase:'invite'|'playing'|'ended'; host:Player; turn:Player; winner:Player|'draw'|null; board:number[]; tokens:number[][]; die:number; ludoVersion?:number; lastDie?:number; sixes?:number; moves:string[]; fen:string; drawOffer?:Player|null; lastMove?:{from:string;to:string}};
export function newGame(kind:Kind, host:Player):Game {
 return {kind,phase:'invite',host,turn:host,winner:null,board:kind==='xiangqi'?initialXiangqi():Array(kind==='connect4'?42:9).fill(0),tokens:[[-1,-1,-1,-1],[-1,-1,-1,-1]],die:0,...(kind==='ludo'?{ludoVersion:2,lastDie:0,sixes:0}:{}),moves:[],fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'};
}
export function ludoChoices(g:Game):number[] {
 const side=g.turn===g.host?0:1;
 return g.tokens[side].flatMap((n,i)=> ludoCanMove(n,g.die,g.ludoVersion)?[i]:[]);
}
export function playGame(g:Game, player:Player, action:any, roll=()=>Math.floor(crypto.getRandomValues(new Uint32Array(1))[0]/4294967296*6)+1):Game {
 const n:Game=JSON.parse(JSON.stringify(g));
 const fail=()=>{throw new Error('Action is not allowed for this game.');};
 if(action.type==='accept'&&g.phase==='invite'&&player!==g.host){n.phase='playing';return n;}
 if(action.type==='decline'&&g.phase==='invite'&&player!==g.host || action.type==='cancel'&&g.phase==='invite'&&player===g.host){n.phase='ended';n.winner='draw';return n;}
 if(action.type==='resign'&&g.phase==='playing'){n.phase='ended';n.winner=opponent(player);return n;}
 if(g.kind==='chess'&&g.phase==='playing'){
  if(action.type==='offerDraw'&&!g.drawOffer){n.drawOffer=player;return n;}
  if((action.type==='acceptDraw'||action.type==='declineDraw')&&g.drawOffer===opponent(player)){n.drawOffer=null;if(action.type==='acceptDraw'){n.phase='ended';n.winner='draw';}return n;}
 }
 if(g.phase!=='playing'||g.turn!==player) return fail() as never;
 const side=player===g.host?0:1;
 if(g.kind==='ludo'){
  if(action.type==='roll'&&!g.die){
   n.die=roll();
   if(!Number.isInteger(n.die)||n.die<1||n.die>6)return fail() as never;
   n.lastDie=n.die;
   if(g.ludoVersion===2){
    n.sixes=n.die===6?(g.sixes||0)+1:0;
    if(n.sixes>=3){n.turn=opponent(player);n.die=0;n.sixes=0;return n;}
   }
   if(!ludoChoices(n).length){
    if(n.die!==6||g.ludoVersion!==2){n.turn=opponent(player);n.sixes=0;}
    n.die=0;
   } return n;
  }
  const i=action.index;
  if(action.type!=='move'||!Number.isInteger(i)||!ludoChoices(g).includes(i))return fail() as never;
  const old=n.tokens[side][i]; const next=old===-1?0:old+g.die; n.tokens[side][i]=next;
  const absolute=ludoTrackIndex(side,next,g.ludoVersion); let capture=false;
  if(absolute>=0 && !safe.includes(absolute)){
   n.tokens[1-side]=n.tokens[1-side].map(x=>{if(ludoTrackIndex(1-side,x,g.ludoVersion)===absolute){capture=true;return -1;}return x;});
  }
  if(n.tokens[side].every(x=>x===ludoFinish(g.ludoVersion))){n.phase='ended';n.winner=player;}
  else if(g.die!==6&&!capture&&!(g.ludoVersion===2&&next===ludoFinish(g.ludoVersion))){n.turn=opponent(player);n.sixes=0;}
  n.die=0; return n;
 }
 if(g.kind==='chess')return fail() as never;
 if(g.kind==='xiangqi'){
  const from=action.from,to=action.to,s=side===0?1:-1;
  if(action.type!=='move'||!legalXiangqi(g.board,from,to,s))return fail() as never;
  n.board[to]=n.board[from];n.board[from]=0;
  n.moves.push(`${from+1} → ${to+1}`);
  if(!hasXiangqiMove(n.board,-s)){n.phase='ended';n.winner=player;}else if(n.moves.length>=600){n.phase='ended';n.winner='draw';}else n.turn=opponent(player);
  return n;
 }
 if(action.type!=='move'||!Number.isInteger(action.index))return fail() as never;
 const w=g.kind==='ttt'?3:7,h=g.kind==='ttt'?3:6,k=g.kind==='ttt'?3:4;
 let index=action.index;
 if(g.kind==='connect4'){
  if(index<0||index>=w)return fail() as never;
  let r=h-1;while(r>=0&&n.board[r*w+index])r--;if(r<0)return fail() as never;index=r*w+index;
 }
 if(index<0||index>=n.board.length||n.board[index])return fail() as never;
 const val=side+1;n.board[index]=val;
 const row=Math.floor(index/w),col=index%w;
 for(const [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]]){
  let count=1;for(const sign of [-1,1])for(let j=1;j<k;j++){
   const r=row+dr*j*sign,c=col+dc*j*sign;
   if(r<0||r>=h||c<0||c>=w||n.board[r*w+c]!==val)break;count++;
  }
  if(count>=k){n.phase='ended';n.winner=player;return n;}
 }
 if(n.board.every(Boolean)){n.phase='ended';n.winner='draw';}else n.turn=opponent(player);
 return n;
}
