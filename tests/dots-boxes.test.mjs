import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,playGame,gameForPlayer} from '../worker/workspace-games.ts';
import {boxEdges,drawEdge,dotsScore,DOTS_BOARD_SIZE,EDGE_COUNT,BOX_COUNT} from '../shared/dots-boxes.ts';
import {QUESTIONS,VIBE_QUESTION_START} from '../shared/friend-games.ts';
const A='person_1', B='person_2';
const start=()=>playGame(newGame('dots',A),B,{type:'accept'});
const move=(g,p,index)=>playGame(g,p,{type:'move',index});
test('dots geometry has 24 distinct edges, each borders one or two boxes',()=>{
 const edges=Array.from({length:BOX_COUNT},(_,i)=>boxEdges(i)).flat();assert.equal(new Set(edges).size,EDGE_COUNT);for(let i=0;i<EDGE_COUNT;i++)assert.ok([1,2].includes(edges.filter(e=>e===i).length));
});
test('dots turn and edge validation',()=>{let g=start();assert.equal(g.board.length,DOTS_BOARD_SIZE);assert.throws(()=>move(g,B,0));for(const i of [-1,24,0.5,'1',null])assert.throws(()=>move(g,A,i));g=move(g,A,0);assert.equal(g.turn,B);assert.throws(()=>move(g,B,0));});
test('completing a box awards ownership and another turn',()=>{let g=start();g=move(g,A,0);g=move(g,B,3);g=move(g,A,12);g=move(g,B,13);assert.equal(g.board[24],2);assert.equal(g.turn,B);assert.equal(dotsScore(g.board,2),1);});
test('shared edge can claim two boxes at once',()=>{let b=Array(DOTS_BOARD_SIZE).fill(0);for(const e of [0,1,3,4,12,14])b[e]=1;const r=drawEdge(b,13,2);assert.equal(r.claimed,2);assert.equal(dotsScore(r.board,2),2);assert.equal(b[13],0);});
test('all edges played ends match and selects player with most boxes',()=>{let g=start();for(let i=0;i<EDGE_COUNT;i++)g=move(g,g.turn,i);assert.equal(g.phase,'ended');const a=dotsScore(g.board,1),b=dotsScore(g.board,2);assert.equal(a+b,9);assert.equal(g.winner,a>b?A:B);assert.throws(()=>move(g,g.turn,0));});
test('new question pool is distinct from historical questions',()=>{assert.equal(QUESTIONS.length-VIBE_QUESTION_START,1500);const g=newGame('friendmatch',A);assert.ok(g.quiz.questions.every(i=>i>=VIBE_QUESTION_START));g.quiz.questions[0]=0;assert.equal(gameForPlayer(g,A).quiz.rounds[0].prompt,'Your ideal weekend?');});
