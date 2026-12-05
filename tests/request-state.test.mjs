import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createRequestScope} from '../worker/request-scope.ts';
import {mergeState,persistStateChanges,StateConflict} from '../worker/state-merge.ts';
import {readFileSync} from 'node:fs';
test('Overlapping async invocations keep isolated data and queues',async()=>{
 const scope=createRequestScope(); let release;const gate=new Promise(r=>release=r);
 const a=scope.run({name:'a',db:{name:'A'}},async()=>{await gate;assert.equal(scope.current().name,'a');scope.current().db.name='A2';});
 await scope.run({name:'b',db:{name:'B'}},async()=>{release();await Promise.resolve();assert.equal(scope.current().db.name,'B');});
 await a;assert.throws(()=>scope.current(),/Missing/);
});
test('Concurrent independent settings edits and password changes are not lost',()=>{
 const base={users:{person_1:{name:'Old',passwordHash:'old'},person_2:{name:'Old2'}},settings:{theme:'a'}};
 const local=structuredClone(base);local.settings.theme='b';local.users.person_2.name='Sopie';
 const remote=structuredClone(base);remote.users.person_1.passwordHash='new';
 const merged=mergeState(base,local,remote);
 assert.equal(merged.users.person_1.passwordHash,'new');assert.equal(merged.settings.theme,'b');assert.equal(merged.users.person_2.name,'Sopie');
});
test('Same-field edits fail closed instead of silently overwriting',()=>{
 assert.throws(()=>mergeState({admin:{passwordHash:'a'}},{admin:{passwordHash:'b'}},{admin:{passwordHash:'c'}}),StateConflict);
});
test('Audit logs from concurrent logins remain present',()=>{
 const old={id:'old',timestamp:1},a={id:'a',timestamp:2},b={id:'b',timestamp:3};
 assert.deepEqual(mergeState({logs:[old]},{logs:[a,old]},{logs:[b,old]}).logs,[b,a,old]);
});
test('State update uses D1 compare-and-swap and retries concurrent unrelated changes',async()=>{
 const raw=new DatabaseSync(':memory:');raw.exec("CREATE TABLE synax_state(id TEXT PRIMARY KEY,state TEXT,updated_at TEXT)");
 const base={settings:{theme:'a'},admin:{passwordHash:'old'}};
 raw.prepare('INSERT INTO synax_state VALUES (?,?,?)').run('main',JSON.stringify(base),'');
 let race=true;const binding={prepare(sql){return {first(){return raw.prepare(sql).get();},bind(...args){return {run(){if(race){race=false;raw.prepare("UPDATE synax_state SET state=?").run(JSON.stringify({settings:{theme:'a'},admin:{passwordHash:'new'}}));}const r=raw.prepare(sql).run(...args);return {meta:{changes:Number(r.changes)}};}}}};}};
 await persistStateChanges(binding,base,{...base,settings:{theme:'b'}});
 assert.deepEqual(JSON.parse(raw.prepare('SELECT state FROM synax_state').get().state),{settings:{theme:'b'},admin:{passwordHash:'new'}});
});
test('Existing-state rename is idempotent and leaves password and session fields intact',()=>{
 const text=readFileSync(new URL('../server.cloudflare.ts',import.meta.url),'utf8');
 const sql=text.match(/prepare\(`(UPDATE synax_state SET\s+state=json_set\(state,'\$\.users\.person_1\.name'[\s\S]+?identityDesignRevision'\),0\)<>1)`\)/)?.[1];
 assert.ok(sql);
 const raw=new DatabaseSync(':memory:');raw.exec("CREATE TABLE synax_state(id TEXT PRIMARY KEY,state TEXT,updated_at TEXT)");
 const base={users:{person_1:{name:'Old',passwordHash:'hash1'},person_2:{name:'Other',passwordHash:'hash2'}},sessions:{},admin:{passwordHash:'adminhash'}};
 raw.prepare('INSERT INTO synax_state VALUES (?,?,?)').run('main',JSON.stringify(base),'');
 assert.equal(Number(raw.prepare(sql).run('now').changes),1);
 const state=JSON.parse(raw.prepare('SELECT state FROM synax_state').get().state);
 assert.equal(state.users.person_1.name,'Sopie');assert.equal(state.users.person_2.name,'Sopie');assert.equal(state.admin.passwordHash,'adminhash');
 state.users.person_1.name='Later change';raw.prepare('UPDATE synax_state SET state=?').run(JSON.stringify(state));
 assert.equal(Number(raw.prepare(sql).run('later').changes),0);
 assert.equal(JSON.parse(raw.prepare('SELECT state FROM synax_state').get().state).users.person_1.name,'Later change');
});
