import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {track,safe,tokenPosition,ludoCanMove,ludoFinish,ludoTrackIndex} from '../shared/ludo-layout.ts';
import {newGame,playGame,ludoChoices} from '../worker/workspace-games.ts';
import {schemaStatements} from '../worker/ensure-schema.ts';
const A='person_1',B='person_2';
const start=()=>playGame(newGame('ludo',A),B,{type:'accept'});
const move=(g,index)=>playGame(g,g.turn,{type:'move',index});
const roll=(g,n)=>playGame(g,g.turn,{type:'roll'},()=>n);
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('admin timer route no longer references identity password variables; persists before notifying',()=>{
 const src=read('server.cloudflare.ts');
 const body=src.slice(src.indexOf("  // Admin: Reset Time / Grant Extra Time"),src.indexOf("  // Admin: Update App"));
 assert.ok(!body.includes('person_1?.password'));
 assert.ok(!body.includes('person_2?.password'));
 assert.ok(body.indexOf('await flushPersistence()')<body.indexOf('broadcast({'));
 assert.match(body,/requireAdminAuth/);
});
test('atomic admin reset clears both counters, increments usage version and preserves other user',()=>{
 const db=new DatabaseSync(':memory:');
 db.exec(schemaStatements.find(s=>s.startsWith('CREATE TABLE IF NOT EXISTS synax_user_usage')));
 db.exec("INSERT INTO synax_user_usage(user_id,continuous_used_seconds,daily_used_seconds,active,active_started_at,last_heartbeat,usage_version) VALUES('person_1',40,180,1,1,10,7),('person_2',30,80,0,NULL,0,9)");
 const src=read('server.cloudflare.ts');
 const part=src.slice(src.indexOf('async function resetPersistentUsage'),src.indexOf('export async function runDailyUsageReset'));
 const sql=part.match(/prepare\(`([\s\S]+?)`\)/)[1];
 db.prepare(sql).run(A,'2026-12-05',1000,'now');
 const a=db.prepare('SELECT * FROM synax_user_usage WHERE user_id=?').get(A);
 const b=db.prepare('SELECT * FROM synax_user_usage WHERE user_id=?').get(B);
 assert.equal(a.daily_used_seconds,0);assert.equal(a.continuous_used_seconds,0);assert.equal(a.usage_version,8);assert.equal(a.active_started_at,1000);assert.equal(b.daily_used_seconds,80);
 db.prepare(sql).run(B,'2026-12-05',2000,'now');
 assert.equal(db.prepare('SELECT active_started_at FROM synax_user_usage WHERE user_id=?').get(B).active_started_at,null);
 db.exec('DELETE FROM synax_user_usage');
 db.prepare(sql).run(A,'2026-12-05',3000,'now');
 assert.equal(db.prepare('SELECT usage_version FROM synax_user_usage WHERE user_id=?').get(A).usage_version,1);
 db.close();
});
test('each new Ludo route has 57 distinct positions including six home steps; adjacent steps are correct',()=>{
 for(const s of [0,1]){
  const points=Array.from({length:57},(_,v)=>tokenPosition(s,0,v,2));
  assert.equal(new Set(points.map(x=>x.join(','))).size,57);
  for(let i=1;i<points.length;i++){const [a,b]=points[i-1], [c,d]=points[i];assert.equal(Math.max(Math.abs(a-c),Math.abs(b-d)),1);}
  assert.equal(ludoTrackIndex(s,51,2),-1);
  assert.equal(ludoFinish(2),56);
 }
 assert.deepEqual(tokenPosition(0,0,51,2),[7,1]);assert.deepEqual(tokenPosition(1,0,51,2),[7,13]);
});
test('Ludo safe squares protect opponent and home lanes cannot be captured',()=>{
 let g=start();g.tokens=[[6,-1,-1,-1],[34,-1,-1,-1]];g.die=2;
 g=move(g,0);assert.equal(g.tokens[1][0],34);assert.equal(g.turn,B);
 g=start();g.tokens=[[50,-1,-1,-1],[25,-1,-1,-1]];g.die=1;
 g=move(g,0);assert.equal(g.tokens[0][0],51);assert.equal(g.tokens[1][0],25);
});
test('Ludo third consecutive six passes turn; finishing a pawn gives extra roll',()=>{
 let g=start();g=move(roll(g,6),0);g=move(roll(g,6),1);g=roll(g,6);
 assert.equal(g.turn,B);assert.equal(g.die,0);assert.equal(g.lastDie,6);
 g=start();g.tokens[0]=[55,-1,-1,-1];g.die=1;g=move(g,0);
 assert.equal(g.tokens[0][0],56);assert.equal(g.turn,A);
});
test('saved legacy Ludo matches retain original finish count and remain playable',()=>{
 let g=start();delete g.ludoVersion;g.tokens[0]=[56,57,57,57];g.die=1;
 assert.equal(ludoCanMove(56,1),true);
 g=move(g,0);assert.equal(g.winner,A);assert.deepEqual(tokenPosition(0,0,57),[7,6]);
});
test('both local pawn assets and classic board rendering are present',()=>{
 for(const color of ['red','yellow'])assert.match(read('public/ludo/'+color+'.svg'),/<svg[^>]+viewBox=/);
 const source=read('src/components/WorkspaceBoards.tsx');
 assert.match(source,/LudoArtwork/);assert.match(source,/ludoCanMove\(v,game.die,game.ludoVersion\)/);
});
