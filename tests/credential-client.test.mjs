import { test } from 'node:test';
import assert from 'node:assert/strict';
import { callCredentialService } from '../worker/credential-client.ts';
const fake = handler => ({idFromName: name => name, get: id => ({fetch: handler})});
const hash = '$2b$10$'+'a'.repeat(53);
test('credential RPC accepts a bcrypt hash and validates request', async () => {
  assert.equal(await callCredentialService(fake(async req => {
    assert.equal(new URL(req.url).pathname,'/credentials');
    assert.equal((await req.json()).operation,'hash');
    return Response.json({hash});
  }), 'hash', 'synthetic-test-password'),hash);
});
test('credential RPC preserves false compare and rejects malformed response', async () => {
  assert.equal(await callCredentialService(fake(async()=>Response.json({valid:false})), 'compare','test',hash),false);
  await assert.rejects(callCredentialService(fake(async()=>Response.json({hash:'bad'})),'hash','test'),{code:'CREDENTIAL_RESPONSE'});
});
test('credential RPC maps failures without disclosing upstream message', async () => {
  await assert.rejects(callCredentialService(fake(async()=>{throw new Error('CPU time limit exceeded: private detail');}),'hash','test'), {message:'CREDENTIAL_CPU'});
  await assert.rejects(callCredentialService(fake(async()=>new Response('',{status:429})),'hash','test'),{code:'CREDENTIAL_LIMIT'});
  await assert.rejects(callCredentialService(fake(async()=>new Response('',{status:503,headers:{'X-Synax-Credential-Error':'CREDENTIAL_HASH_FAILURE'}})),'hash','test'),{code:'CREDENTIAL_HASH_FAILURE'});
});
