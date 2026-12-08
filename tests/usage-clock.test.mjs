import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateRemaining } from '../src/services/clock.ts';
test('countdown pauses outside the active heartbeat lease',()=>{
  const snapshot={remainingSeconds:1800,serverTimestamp:100000,timerActiveUntil:115000};
  assert.equal(estimateRemaining(snapshot,110000),1790);
  assert.equal(estimateRemaining(snapshot,700000),1785);
  assert.equal(estimateRemaining({...snapshot,timerActiveUntil:null},700000),1800);
});
