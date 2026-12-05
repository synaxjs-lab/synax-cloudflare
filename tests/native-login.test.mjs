import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { handleNativeLogin } from '../worker/native-login.ts';
import { isSessionValid } from '../worker/security.ts';
function fixture() {
 const raw=new DatabaseSync(':memory:'); raw.exec(readFileSync(new URL('../migrations/0001_initial.sql',import.meta.url),'utf8'));
 const hash='$2b$10$'+'a'.repeat(53);
 const state={users:{person_1:{id:'person_1',slot:1,name:'A',allowedMinutes:60,passwordHash:hash},person_2:{id:'person_2',slot:2,name:'B',allowedMinutes:60,passwordHash:hash}},admin:{passwordHash:hash},settings:{timeOverMessage:'Time expired',warningMinutes:[10,5,1]},logs:[],sessions:{}};
 raw.prepare('INSERT INTO synax_state VALUES (?,?,?)').run('main',JSON.stringify(state),new Date().toISOString());
 const d1={prepare(sql){return {bind(...values){return {first(){return raw.prepare(sql).get(...values)??null;},all(){return {results:raw.prepare(sql).all(...values)};},run(){const r=raw.prepare(sql).run(...values);return {success:true,meta:{changes:Number(r.changes)}};}};}};},async batch(stmts){raw.exec('BEGIN');try{const r=stmts.map(x=>x.run());raw.exec('COMMIT');return r;}catch(e){raw.exec('ROLLBACK');throw e;}}};
 const calls=[]; const env={SYNAX_DB:d1,SYNAX_REALTIME_HUB:{idFromName:n=>n,get:n=>({fetch:async req=>{calls.push(n);assert.equal(n,'credentials-v1');const body=await req.json();return Response.json({valid:body.password==='test-only-password'});}})}};
 const login=(account,password='test-only-password')=>handleNativeLogin(new Request('https://example.invalid/api/auth/'+(account==='admin'?'admin-login':'login'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({userId:account,password})}),env,account==='admin');
 const update=()=>raw.prepare("UPDATE synax_state SET state=? WHERE id='main'").run(JSON.stringify(state));
 return {raw,state,env,calls,login,update};
}
test('All three native logins persist valid sessions and never contact main realtime object',async()=>{
 const {raw,calls,login}=fixture();
 for(const account of ['person_1','person_2','admin']) { const r=await login(account);const b=await r.json();assert.equal(r.status,200,JSON.stringify(b));assert.ok(b.token);assert.equal(r.headers.get('x-synax-auth-revision'),'native-login-r2');assert.ok(!JSON.stringify(b).includes('passwordHash'));assert.match(r.headers.get('set-cookie'),/HttpOnly; Secure; SameSite=Strict/);const row=raw.prepare('SELECT * FROM synax_sessions WHERE token=?').get(b.token);assert.equal(row.user_id,account);assert.ok(isSessionValid(row));if(account!=='admin')assert.equal(b.timeStatus.remainingSeconds,3600); }
 assert.deepEqual(calls,['credentials-v1','credentials-v1','credentials-v1']);assert.equal(JSON.parse(raw.prepare('SELECT state FROM synax_state').get().state).logs.length,3);raw.close();
});
test('Admin relogin revokes old admin token, retains user tokens',async()=>{const {raw,login}=fixture();const u=await(await login('person_1')).json();const a=await(await login('admin')).json();const b=await(await login('admin')).json();assert.notEqual(a.token,b.token);assert.equal(raw.prepare('SELECT * FROM synax_sessions WHERE token=?').get(a.token),undefined);assert.ok(raw.prepare('SELECT * FROM synax_sessions WHERE token=?').get(u.token));assert.ok(raw.prepare('SELECT * FROM synax_sessions WHERE token=?').get(b.token));raw.close();});
test('Invalid passwords rate-limited; no session issued',async()=>{const {raw,login}=fixture();for(let i=0;i<5;i++)assert.equal((await login('admin','wrong')).status,401);assert.equal((await login('admin')).status,429);assert.equal(raw.prepare('SELECT COUNT(*) AS n FROM synax_sessions').get().n,0);raw.close();});
test('Locked users and exhausted users remain blocked',async()=>{const {raw,state,update,login}=fixture();state.users.person_1.isLocked=true;update();assert.equal((await login('person_1')).status,403);raw.prepare('INSERT INTO synax_user_usage(user_id,daily_used_seconds) VALUES (?,?)').run('person_2',3600);const r=await login('person_2');assert.equal(r.status,403);assert.equal((await r.json()).error,'TIME_EXPIRED');assert.equal(raw.prepare('SELECT COUNT(*) AS n FROM synax_sessions').get().n,0);raw.close();});
test('Missing session table returns bounded diagnostic without issuing token',async()=>{const {raw,login}=fixture();raw.exec('DROP TABLE synax_sessions');const r=await login('admin');assert.equal(r.status,503);const b=await r.json();assert.equal(b.code,'ADMIN_LOGIN_SESSION_WRITE:MISSING_TABLE');assert.ok(!b.token);raw.close();});
test('Password change during verification prevents session creation and preserves old session',async()=>{const {raw,state,env,update,login}=fixture();const a=await(await login('admin')).json();env.SYNAX_REALTIME_HUB.get=()=>({fetch:async()=>{state.admin.passwordHash='$2b$10$'+'b'.repeat(53);update();return Response.json({valid:true});}});assert.equal((await login('admin')).status,409);assert.ok(raw.prepare('SELECT * FROM synax_sessions WHERE token=?').get(a.token));raw.close();});
