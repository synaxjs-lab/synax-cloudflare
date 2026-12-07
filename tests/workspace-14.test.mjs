import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initialXiangqi,legalXiangqi,inXiangqiCheck,hasXiangqiMove} from '../shared/xiangqi.ts';
import {newGame,playGame} from '../worker/workspace-games.ts';
import {clockOptions,makeClock,clockLeft,clockAfterMove} from '../shared/chess-clock.ts';
const A='person_1',B='person_2';
test('Xiangqi has 32 initial pieces, legal opening, turn enforcement',()=>{
 const board=initialXiangqi();assert.equal(board.filter(Boolean).length,32);assert.equal(board[85],1);assert.equal(board[4],-1);assert.equal(inXiangqiCheck(board,1),false);
 assert.equal(legalXiangqi(board,54,45,1),true);assert.equal(legalXiangqi(board,54,55,1),false);
 let game=playGame(newGame('xiangqi',A),B,{type:'accept'});
 assert.throws(()=>playGame(game,B,{type:'move',from:27,to:36}));
 game=playGame(game,A,{type:'move',from:54,to:45});assert.equal(game.turn,B);assert.equal(game.board[45],7);assert.equal(game.board[54],0);assert.equal(hasXiangqiMove(game.board,-1),true);
});
test('Xiangqi horse leg, elephant river, cannon screen and facing-general rules',()=>{
 let b=Array(90).fill(0);b[4]=-1;b[85]=1;b[49]=7;b[82]=4;b[73]=7;
 assert.equal(legalXiangqi(b,82,63,1),false);b[73]=0;assert.equal(legalXiangqi(b,82,63,1),true);
 b[47]=3;assert.equal(legalXiangqi(b,47,31,1),false);
 b[63]=6;b[18]=-5;assert.equal(legalXiangqi(b,63,18,1),false);b[36]=7;assert.equal(legalXiangqi(b,63,18,1),true);
 b[49]=0;assert.equal(inXiangqiCheck(b,1),true);
});
test('server clocks charge only running side, stop after end, and never go negative',()=>{
 assert.ok(clockOptions.includes(10));let c={...makeClock(10),startedAt:1000};
 assert.equal(clockLeft(c,0,31000,0),570000);assert.equal(clockLeft(c,1,31000,0),600000);
 c=clockAfterMove(c,0,31000);assert.equal(c.remaining[0],570000);assert.equal(c.startedAt,31000);
 c=clockAfterMove(c,1,700000,true);assert.equal(c.remaining[1],0);assert.equal(c.startedAt,null);assert.equal(clockLeft(c,0,900000,0),570000);
});
test('games enter through settings only and focus is removed and existing chat is reused',()=>{
 const s=readFileSync(new URL('../src/components/ChatRoom.tsx',import.meta.url),'utf8');
 assert.ok(!s.includes('className="sx-destinations"'));assert.ok(s.includes("openDestination('games')"));assert.ok(!s.includes("openDestination('focus')"));assert.ok(s.includes('data-game-chat'));assert.ok(s.includes('onToggleChat'));assert.equal((s.match(/<MessageComposer/g)||[]).length,1);
});
test('bundled SVG chess pieces exist for both colors',()=>{
 for(const c of ['w','b'])for(const k of ['k','q','r','b','n','p'])assert.match(readFileSync(new URL('../public/chess/'+c+k+'.svg',import.meta.url),'utf8'),/viewBox="[^"]+"/);
});
