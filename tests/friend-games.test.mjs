import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,playGame,kinds,gameForPlayer} from '../worker/workspace-games.ts';
import {QUESTIONS,gomokuWin,GOMOKU_SIZE,VIBE_QUESTION_START} from '../shared/friend-games.ts';
import {readFileSync} from 'node:fs';
const A='person_1',B='person_2';
const start=k=>playGame(newGame(k,A),B,{type:'accept'});
const ans=(g,p,choice,round=g.quiz.round,id=g.quiz.id)=>playGame(g,p,{type:'answer',quizId:id,round,choice});
test('new games are enabled and old Xiangqi is not exposed',()=>{
 assert.ok(kinds.includes('friendmatch'));assert.ok(kinds.includes('dots'));assert.ok(!kinds.includes('gomoku'));assert.ok(!kinds.includes('xiangqi'));
 const t=readFileSync(new URL('../worker/workspace.ts',import.meta.url),'utf8');assert.match(t,/filter\(\(r:any\)=>kinds.includes\(r.kind\)\)/);assert.match(t,/game:gameForPlayer\(next,user\)/);assert.match(t,/game:gameForPlayer\(JSON.parse\(r.state\),user\)/);
});
test('quiz picks ten unique valid questions and does not reveal future questions',()=>{
 const g=newGame('friendmatch',A);assert.equal(new Set(g.quiz.questions).size,10);assert.ok(g.quiz.questions.every(i=>i>=VIBE_QUESTION_START&&QUESTIONS[i].options.length===4));
 const v=gameForPlayer(g,A).quiz;assert.equal(v.rounds.length,1);assert.equal(v.questions,undefined);assert.equal(v.answers,undefined);assert.throws(()=>ans(g,A,0));
});
test('quiz allows either user first, hides answer, locks duplicate and stale answers',()=>{
 let g=start('friendmatch');const before=g.quiz.id;
 g=ans(g,B,2);let v=gameForPlayer(g,A).quiz;assert.equal(v.rounds[0].partner,null);assert.equal(v.rounds[0].partnerAnswered,true);assert.equal(v.matches,0);
 assert.equal(gameForPlayer(g,B).quiz.rounds[0].mine,2);assert.throws(()=>ans(g,B,1));assert.throws(()=>ans(g,A,4));assert.throws(()=>ans(g,A,0,0,'wrong-id'));
 g=ans(g,A,2);v=gameForPlayer(g,A).quiz;assert.equal(v.round,1);assert.equal(v.rounds[0].partner,2);assert.equal(v.matches,1);assert.throws(()=>ans(g,A,1,0,before));
});
test('ten answers produce accurate score and no competitive winner',()=>{
 let g=start('friendmatch');for(let i=0;i<10;i++){g=ans(g,A,0);g=ans(g,B,i<7?0:1);}
 const v=gameForPlayer(g,A).quiz;assert.equal(g.phase,'ended');assert.equal(g.winner,null);assert.equal(v.completed,10);assert.equal(v.matches,7);assert.equal(v.complete,true);assert.throws(()=>ans(g,A,0));
});
test('ending early never leaks an unmatched choice',()=>{let g=start('friendmatch');g=ans(g,B,3);g=playGame(g,A,{type:'resign'});assert.equal(gameForPlayer(g,A).quiz.rounds[0].partner,null);});
test('Gomoku alternates turns, rejects occupied and out of bounds, wins on five',()=>{
 let g=start('gomoku');assert.equal(g.board.length,225);const move=(p,i)=>{g=playGame(g,p,{type:'move',index:i});};
 assert.throws(()=>move(B,0));assert.throws(()=>move(A,225));
 for(let i=0;i<4;i++){move(A,i);assert.throws(()=>move(B,i));move(B,15+i);}
 move(A,4);assert.equal(g.winner,A);assert.equal(g.phase,'ended');assert.throws(()=>move(B,19));
});
test('Gomoku recognizes horizontal, vertical and diagonals without wrapping',()=>{
 for(const step of [1,15,16,14]){const board=Array(225).fill(0);const start=step===14?10:0;for(let i=0;i<5;i++)board[start+i*step]=2;assert.equal(gomokuWin(board,start+4*step),true);}
 const b=Array(225).fill(0);for(let i=13;i<18;i++)b[i]=1;assert.equal(gomokuWin(b,15),false);
});
test('focus is removed from the UI and no new timer can be created',()=>{
 const chat=readFileSync(new URL('../src/components/ChatRoom.tsx',import.meta.url),'utf8');const tools=readFileSync(new URL('../src/components/WorkspaceTools.tsx',import.meta.url),'utf8');const worker=readFileSync(new URL('../worker/workspace.ts',import.meta.url),'utf8');
 assert.doesNotMatch(chat,/openDestination\('focus'\)/);assert.doesNotMatch(chat,/partnerStatus\.song\?\.title/);assert.doesNotMatch(tools,/section==='focus'/);assert.match(worker,/const focus=0/);assert.match(tools,/FriendMatchBoard/);assert.match(tools,/DotsBoxesBoard/);
});
