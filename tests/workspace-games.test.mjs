import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,playGame,ludoChoices} from '../worker/workspace-games.ts';
const A='person_1',B='person_2';
const start=k=>playGame(newGame(k,A),B,{type:'accept'});
const move=(g,p,index)=>playGame(g,p,{type:'move',index});
test('game invitations require the other account; no move before acceptance',()=>{
 const g=newGame('ttt',A);
 assert.throws(()=>playGame(g,A,{type:'accept'}));
 assert.throws(()=>move(g,A,0));
 assert.equal(playGame(g,B,{type:'accept'}).phase,'playing');
 assert.equal(playGame(g,A,{type:'cancel'}).phase,'ended');
});
test('tic-tac-toe rejects illegal turns and occupied cells, detects a win',()=>{
 let g=start('ttt');assert.throws(()=>move(g,B,0));g=move(g,A,0);
 assert.throws(()=>move(g,B,0));g=move(g,B,3);g=move(g,A,1);g=move(g,B,4);g=move(g,A,2);
 assert.equal(g.winner,A);assert.equal(g.phase,'ended');assert.throws(()=>move(g,B,7));
});
test('connect four enforces gravity and detects a vertical win',()=>{
 let g=start('connect4');for(let i=0;i<3;i++){g=move(g,A,0);g=move(g,B,1);}
 g=move(g,A,0);assert.equal(g.winner,A);assert.equal(g.board[35],1);assert.equal(g.board[14],1);
});
test('ludo requires a six to leave base and rejects out-of-turn or repeated rolls',()=>{
 let g=start('ludo');g=playGame(g,A,{type:'roll'},()=>2);assert.equal(g.turn,B);
 g=playGame(g,B,{type:'roll'},()=>6);assert.deepEqual(ludoChoices(g),[0,1,2,3]);
 assert.throws(()=>playGame(g,B,{type:'roll'},()=>6));g=move(g,B,0);assert.equal(g.tokens[1][0],0);assert.equal(g.turn,B);
});
test('ludo captures on ordinary squares and requires exact home rolls',()=>{
 let g=start('ludo');g.tokens=[[1,-1,-1,-1],[29,-1,-1,-1]];g.die=2;
 g=move(g,A,0);assert.equal(g.tokens[1][0],-1);assert.equal(g.turn,A);
 g.tokens[0]=[56,57,57,57];g.die=2;assert.deepEqual(ludoChoices(g),[]);assert.throws(()=>move(g,A,0));
 g.die=1;g=move(g,A,0);assert.equal(g.winner,A);
});
test('resignation gives the other user a win',()=>{
 assert.equal(playGame(start('chess'),B,{type:'resign'}).winner,A);
});
