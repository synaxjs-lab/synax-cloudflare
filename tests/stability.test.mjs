import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { ensureSynaxSchema, requiredTables } from '../worker/ensure-schema.ts';
import { d1RestFetch } from '../worker/d1-rest.ts';
import { readFile } from 'node:fs/promises';
class D1 {
  constructor(raw) { this.raw=raw; }
  prepare(sql) {
    const stmt=this.raw.prepare(sql);
    let values=[];
    return {bind(...v){values=v;return this;},all(){return {results:stmt.all(...values)};},first(){return stmt.get(...values)||null;},run(){const r=stmt.run(...values);return {meta:{changes:Number(r.changes)}};}};
  }
  async batch(stmts) {
    this.raw.exec('BEGIN');
    try { const out=stmts.map(s=>s.run());this.raw.exec('COMMIT');return out; }
    catch(e){this.raw.exec('ROLLBACK');throw e;}
  }
}
test('schema repair completes a partially initialized database and preserves state',async()=>{
  const raw=new DatabaseSync(':memory:');
  raw.exec("CREATE TABLE synax_state(id TEXT PRIMARY KEY,state TEXT NOT NULL,updated_at TEXT NOT NULL); INSERT INTO synax_state VALUES('main','{}','existing');");
  // SQLite prepares DDL eagerly; mimic D1 deferred prepare when applying schema.
  const d=new D1(raw);
  const prepare=d.prepare.bind(d);
  d.prepare=(sql)=>sql.startsWith('CREATE')?{run:()=>raw.exec(sql)}:prepare(sql);
  assert.equal(await ensureSynaxSchema(d),true);
  const tables=new Set(raw.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r=>r.name));
  assert.ok(requiredTables.every(n=>tables.has(n)));
  assert.equal(raw.prepare("SELECT updated_at FROM synax_state WHERE id='main'").get().updated_at,'existing');
  assert.equal(await ensureSynaxSchema(d),false);
  raw.close();
});
test('idempotency ignores duplicate IDs, but does not silently ignore invalid data',async()=>{
  const raw=new DatabaseSync(':memory:');
  raw.exec(await readFile(new URL('../migrations/0001_initial.sql',import.meta.url),'utf8'));
  const d=new D1(raw);
  const row={id:'m1',client_message_id:'c1',sender_id:'person_1',type:'text',text:'original',timestamp:100,status:'sent'};
  const send=(r)=>d1RestFetch(d,'/rest/v1/synax_messages?on_conflict=client_message_id',{method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=minimal'},body:JSON.stringify(r)});
  await send(row);
  await send({...row,id:'m2',text:'duplicate'});
  assert.equal(raw.prepare('SELECT COUNT(*) AS n FROM synax_messages').get().n,1);
  await assert.rejects(send({...row,id:'m3',client_message_id:'c3',type:'invalid'}),/CHECK constraint/);
  assert.equal(raw.prepare('SELECT text FROM synax_messages').get().text,'original');
  raw.close();
});
test('message enqueue uses a real persistence method and schedules recovery before acknowledgement',async()=>{
  const src=await readFile(new URL('../worker/realtime.ts',import.meta.url),'utf8');
  assert.ok(!src.includes('this.persistEnqueuedMessage('));
  const start=src.indexOf('private async enqueueMessage(');
  const end=src.indexOf('private async ensurePresenceAlarm(',start);
  const body=src.slice(start,end);
  assert.ok(body.includes('await this.persistMessageNow(canonical)'));
  assert.ok(body.indexOf('await this.ensureMessageAlarm()')<body.indexOf('await this.persistMessageNow(canonical)'));
  assert.ok(body.includes('persistedToSupabase: persisted'));
});
