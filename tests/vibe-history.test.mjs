import test from 'node:test';
import assert from 'node:assert/strict';
import {newQuiz,QUESTIONS,VIBE_QUESTION_START,ROUND_COUNT} from '../shared/friend-games.ts';
import {newGame,playGame,gameForPlayer} from '../worker/workspace-games.ts';
import {reconcileGames} from '../shared/game-refresh.ts';
import {readFileSync} from 'node:fs';
const A='person_1',B='person_2';
test('1500 distinct active questions, four different options each',()=>{
 const bank=QUESTIONS.slice(VIBE_QUESTION_START);assert.equal(bank.length,1500);assert.equal(new Set(bank.map(q=>q.prompt.toLowerCase() )).size,1500);for(const q of bank)assert.equal(new Set(q.options).size,4);
});
test('150 successive matches exhaust all 1500 IDs without duplicates; boundary excludes previous match',()=>{
 let g;const seen=new Set();for(let i=0;i<150;i++){
  g=newGame('friendmatch',i%2?B:A,g?.quiz);assert.equal(g.quiz.questions.length,ROUND_COUNT);for(const id of g.quiz.questions){assert.ok(!seen.has(id));seen.add(id);}g=JSON.parse(JSON.stringify(g));
 }assert.equal(seen.size,1500);const next=newGame('friendmatch',B,g.quiz);assert.ok(next.quiz.questions.every(id=>!g.quiz.questions.includes(id)));assert.equal(next.quiz.usedQuestions.length,10);
});
test('legacy quiz without history excludes all previously assigned IDs',()=>{
 const prev=newQuiz();delete prev.usedQuestions;const q=newQuiz(prev);assert.ok(q.questions.every(id=>!prev.questions.includes(id)));assert.equal(q.usedQuestions.length,20);
});
test('partial remaining deck used first and previous match excluded at rollover',()=>{
 const all=Array.from({length:1500},(_,i)=>i+VIBE_QUESTION_START);const prev={...newQuiz(),questions:all.slice(1483,1493),usedQuestions:all.slice(0,1493)};const q=newQuiz(prev);assert.ok(all.slice(1493).every(id=>q.questions.includes(id)));assert.ok(q.questions.every(id=>!prev.questions.includes(id)));assert.equal(new Set(q.questions).size,10);
});
test('history remains private and survives answers, early termination and rematch',()=>{
 let g=newGame('friendmatch',A);g=playGame(g,B,{type:'accept'});g=playGame(g,A,{type:'answer',quizId:g.quiz.id,round:0,choice:2});const other=gameForPlayer(g,B).quiz;assert.equal(other.usedQuestions,undefined);assert.equal(other.partner,undefined);assert.equal(other.rounds[0].partner,null);g=playGame(g,B,{type:'resign'});const next=newGame('friendmatch',B,g.quiz);assert.ok(next.quiz.questions.every(id=>!g.quiz.questions.includes(id)));
 const source=readFileSync(new URL('../worker/workspace.ts',import.meta.url),'utf8');assert.match(source,/newGame\(kind,user,game\?\.quiz\)/);assert.match(source,/WHERE kind=\? AND version=\?/);
});
test('identical or stale game snapshots preserve object identities; new versions update',()=>{
 const old=[{kind:'chess',version:2},{kind:'ludo',version:3}];assert.equal(reconcileGames(old,structuredClone(old)),old);assert.equal(reconcileGames(old,[{kind:'chess',version:1},old[1]]),old);const changed=reconcileGames(old,[{kind:'chess',version:3},{kind:'ludo',version:3}]);assert.notEqual(changed,old);assert.equal(changed[1],old[1]);assert.equal(changed[0].version,3);
});

test('expanded bank stays server-side and only visible rounds are serialized',()=>{
 const all=Array.from({length:1500},(_,i)=>i+VIBE_QUESTION_START);
 let g=newGame('friendmatch',A);g.quiz.usedQuestions=all;
 g=playGame(g,B,{type:'accept'});
 const view=gameForPlayer(g,A).quiz;
 assert.equal(view.rounds.length,1);assert.equal(view.usedQuestions,undefined);assert.equal(view.questions,undefined);
 assert.ok(Buffer.byteLength(JSON.stringify(view))<1500);
 // Even a complete 1500-ID history is small enough for the existing D1 row.
 assert.ok(Buffer.byteLength(JSON.stringify(g))<12000);
});
test('new scenario questions prefer distinct families when enough remain',()=>{
 const extraStart=VIBE_QUESTION_START+100;
 const usedQuestions=Array.from({length:100},(_,i)=>i+VIBE_QUESTION_START);
 const q=newQuiz({...newQuiz(),questions:usedQuestions.slice(-10),usedQuestions});
 assert.ok(q.questions.every(id=>id>=extraStart));
 assert.equal(new Set(q.questions.map(id=>Math.floor((id-extraStart)/100))).size,10);
});
