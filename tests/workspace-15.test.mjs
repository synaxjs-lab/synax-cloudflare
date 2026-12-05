import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EMOTES,normalizePreferences,normalizeActivity,isRecord,validReaction} from '../shared/personalization.ts';
import {newGame,playGame} from '../worker/workspace-games.ts';
test('personal settings reject unsupported themes and clamp numeric values',()=>{
 const x=normalizePreferences({board:{toString:null},density:'anything',dim:1000,sound:false,text:'large',favorites:['🔥','🔥','<svg>',...EMOTES]});
 assert.equal(x.board,'classic');assert.equal(x.density,'comfortable');assert.equal(x.dim,85);assert.equal(x.sound,false);assert.equal(x.text,'large');assert.equal(x.favorites.length,6);assert.equal(new Set(x.favorites).size,6);assert.ok(x.favorites.every(validReaction));
 assert.equal(normalizePreferences({dim:-5}).dim,20);assert.equal(normalizePreferences(null).dim,48);assert.ok(normalizePreferences({favorites:[]}).favorites.length>0);
});
test('custom activity supports Unicode but rejects control and oversized input',()=>{
 assert.equal(normalizeActivity('  Reading 📚  '),'Reading 📚');assert.equal(normalizeActivity(''), '');
 for(const bad of [null,{},42,'abc\nxyz','x'.repeat(41),'\u202ehello','😀'.repeat(41)])assert.equal(normalizeActivity(bad),null);
 assert.ok(isRecord({}));assert.ok(!isRecord(null));assert.ok(!isRecord([]));
});
test('reactions accept only supported emotes',()=>{
 for(const e of EMOTES)assert.equal(validReaction(e),true);
 for(const e of ['',null,{},'<script>','a'.repeat(100)])assert.equal(validReaction(e),false);
});
test('draw offer requires active chess match and partner acceptance',()=>{
 const A='person_1',B='person_2';const invited=newGame('chess',A);
 assert.throws(()=>playGame(invited,A,{type:'offerDraw'}));
 let g=playGame(invited,B,{type:'accept'});
 assert.throws(()=>playGame(g,A,{type:'acceptDraw'}));
 g=playGame(g,A,{type:'offerDraw'});assert.equal(g.drawOffer,A);
 assert.throws(()=>playGame(g,A,{type:'acceptDraw'}));assert.throws(()=>playGame(g,B,{type:'offerDraw'}));
 g=playGame(g,B,{type:'declineDraw'});assert.equal(g.drawOffer,null);assert.equal(g.phase,'playing');
 g=playGame(g,B,{type:'offerDraw'});g=playGame(g,A,{type:'acceptDraw'});assert.equal(g.winner,'draw');assert.equal(g.phase,'ended');
});
test('custom preferences use account-scoped local storage and feed both reaction controls',()=>{
 const chat=readFileSync(new URL('../src/components/ChatRoom.tsx',import.meta.url),'utf8');
 assert.match(chat,/synax-personal-.*currentUser\.id/);assert.match(chat,/favoriteReactions=\{personal\.favorites\}/);assert.match(chat,/favoriteEmotes=\{personal\.favorites\}/);
});
