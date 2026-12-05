import test from 'node:test';
import assert from 'node:assert/strict';
import {track,safe,tokenPosition} from '../shared/ludo-layout.ts';
import {validLastSeen,visibleLastSeen} from '../shared/status-policy.ts';
import {validTransferSize,CHUNK,WINDOW_BYTES,MEMORY_LIMIT} from '../shared/transfer-policy.ts';
test('previously hidden last-seen records become visible; new hiding requests rejected',()=>{
 assert.equal(visibleLastSeen('hidden'),'exact');
 assert.equal(visibleLastSeen(undefined),'exact');
 assert.equal(visibleLastSeen('rounded'),'rounded');
 assert.equal(validLastSeen('hidden'),false);
 assert.equal(validLastSeen('exact'),true);
 assert.equal(validLastSeen('rounded'),true);
});
test('Ludo board has all 52 distinct track cells, eight safe cells and valid home lanes',()=>{
 assert.equal(track.length,52);assert.equal(new Set(track.map(x=>x.join(','))).size,52);
 assert.equal(safe.length,8);
 assert.deepEqual(tokenPosition(0,0,0),track[0]);assert.deepEqual(tokenPosition(1,0,0),track[26]);
 for(let s=0;s<2;s++){const home=new Set();for(let i=0;i<4;i++)home.add(tokenPosition(s,i,-1).join(','));assert.equal(home.size,4);for(let v=-1;v<=57;v++){const [r,c]=tokenPosition(s,0,v);assert.ok(r>=0&&r<15&&c>=0&&c<15);}}
 assert.deepEqual(tokenPosition(0,0,57),[7,6]);assert.deepEqual(tokenPosition(1,0,57),[7,8]);
});
test('direct transfer accepts large safe integer sizes, rejects unsafe values, and bounds in-flight data',()=>{
 assert.equal(validTransferSize(5*1024**3),true);assert.equal(validTransferSize(101*1024**2),true);
 for(const bad of [0,-1,1.1,Infinity,NaN,'1000',Number.MAX_SAFE_INTEGER+1])assert.equal(validTransferSize(bad),false);
 assert.equal(WINDOW_BYTES%CHUNK,0);assert.ok(WINDOW_BYTES<MEMORY_LIMIT);
});
