import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createSessionToken,validSessionToken,isSessionValid,validPassword,validLoginPassword,redactCredentials,safeMediaPath,reserveLoginAttempt } from '../worker/security.ts';

test('Session tokens are random, correctly sized, and distinct',()=>{
 const tokens=Array.from({length:1000},createSessionToken); assert.equal(new Set(tokens).size,1000); assert.ok(tokens.every(validSessionToken)); assert.equal(validSessionToken('demo'),false);
});
test('Session role, expiry and revocation checks fail closed',()=>{
 const now=1700000000000; const base={user_id:'admin',session_start:now-1000,is_expired:0,ended_at:null};
 assert.equal(isSessionValid(base,now),true);
 for(const row of [null,{...base,user_id:'guest'},{...base,ended_at:now},{...base,is_expired:1},{...base,session_start:now+1},{...base,session_start:now-8*3600000}]) assert.equal(isSessionValid(row,now),false);
 assert.equal(isSessionValid({...base,user_id:'person_1',session_start:now-6*86400000},now),true);
 assert.equal(isSessionValid({...base,user_id:'person_2',session_start:now-7*86400000},now),false);
});
test('Password validation and response redaction',()=>{
 assert.equal(validPassword('short'),false); assert.equal(validPassword('a'.repeat(73)),false); assert.equal(validPassword('example-test-password'),true); assert.equal(validLoginPassword(null),false);
 assert.deepEqual(JSON.parse(JSON.stringify({user:{passwordHash:'secret',password_hash:'secret',name:'Test'},token:'login-response'},redactCredentials)),{user:{name:'Test'},token:'login-response'});
});
test('Only expected same-origin media paths are accepted',()=>{
 assert.ok(safeMediaPath('/api/media/12345678-1234-1234-1234-123456789abc'));
 for(const path of ['https://example.com/image.png','javascript:alert(1)','/api/media/../admin','/api/media/12345678-1234-1234-1234-123456789abc?x=1']) assert.equal(safeMediaPath(path),false);
});
test('SQLite login reservation blocks sixth attempt and resets after window',async()=>{
 const raw=new DatabaseSync(':memory:'); raw.exec(readFileSync(new URL('../migrations/0001_initial.sql',import.meta.url),'utf8'));
 const db={prepare(sql){return {bind(...values){return {first(){return raw.prepare(sql).get(...values)??null;}};}};}};
 const now=1700000000000;
 for(let i=0;i<5;i++) assert.equal(await reserveLoginAttempt(db,'admin',now+i),true);
 assert.equal(await reserveLoginAttempt(db,'admin',now+5),false);
 assert.equal(await reserveLoginAttempt(db,'person_1',now+5),true);
 assert.equal(await reserveLoginAttempt(db,'unknown',now+5),false);
 assert.equal(await reserveLoginAttempt(db,'admin',now+15*60000),true);
 raw.close();
});
test('Both migrations apply twice without failure; media reservation cap works',()=>{
 const raw=new DatabaseSync(':memory:');
 for(let i=0;i<2;i++) for(const f of ['0001_initial.sql','0002_media.sql'])raw.exec(readFileSync(new URL('../migrations/'+f,import.meta.url),'utf8'));
 const stmt=raw.prepare('INSERT INTO synax_media_reservations (id,bytes,expires_at) SELECT ?,?,? WHERE (SELECT COALESCE(SUM(bytes),0) FROM synax_media_reservations WHERE expires_at > ?)+? <= 300000000');
 assert.equal(Number(stmt.run('a',299000000,100,0,299000000).changes),1);
 assert.equal(Number(stmt.run('b',2000000,100,0,2000000).changes),0);
 assert.equal(Number(stmt.run('c',2000000,300,101,2000000).changes),1); raw.close();
});
