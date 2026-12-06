import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {activitySlot,formatPresenceTime,catalogSong,storedSong,rankSongs,songDetails} from '../shared/music-status.ts';
import {musicCatalog} from '../worker/music-catalog.ts';
const track={kind:'song',trackExplicitness:'notExplicit',trackId:123,collectionId:234,trackName:'Hello',artistName:'Artist A',collectionName:'Original album',releaseDate:'2020-01-01T00:00:00Z',trackTimeMillis:211000};
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('first five seconds are presence and the timestamp never includes seconds',()=>{
 assert.equal(formatPresenceTime(Date.parse('2026-12-06T08:47:30Z')),'Last seen 14:17');
 assert.equal(formatPresenceTime(0),'Offline');assert.equal(formatPresenceTime(NaN),'Offline');
 for(const [t,v] of [[0,false],[4999,false],[5000,true],[9999,true],[10000,false],[15000,true]])assert.equal(activitySlot(t),v);
 const s=read('src/components/ChatRoom.tsx');assert.match(s,/useState\(false\);\n  const \[musicOpen/);assert.match(s,/performance\.now\(\)-start/);assert.match(s,/showActivity&&/);
});
test('song versions keep distinct IDs even with the same title and include metadata',()=>{
 const a=catalogSong(track),b=catalogSong({...track,trackId:124,artistName:'Artist B',collectionName:'Cover album'}),c=catalogSong({...track,trackId:125,trackName:'Hello remix'});
 assert.deepEqual(rankSongs([c,a,a,b],'hello').map(x=>x.trackId),[123,124,125]);
 assert.equal(songDetails(a),'Original album · 2020 · 3:31');assert.deepEqual(storedSong(a),a);
 assert.equal(catalogSong({...track,trackExplicitness:'explicit'}),null);
});
test('catalog retries transient failure and returns up to fifty matches',async()=>{
 let n=0;const songs=await musicCatalog('Hello',false,async(url)=>{assert.equal(url.searchParams.get('limit'),'50');if(++n===1)throw new DOMException('signal aborted without a reason','AbortError');return Response.json({results:Array.from({length:50},(_,i)=>({...track,trackId:i+1}))});});assert.equal(n,2);assert.equal(songs.length,50);
});
test('timeouts are bounded and use readable messages even if upstream ignores abort',async()=>{
 let n=0;await assert.rejects(musicCatalog('Hello',false,async()=>{n++;return new Promise(()=>{});},[5,5]),/too long/);assert.equal(n,2);
});
test('rate limit is not retried and lookup preserves verification',async()=>{
 let n=0;await assert.rejects(musicCatalog('Hello',false,async()=>{n++;return new Response('',{status:429});}),/busy/);assert.equal(n,1);
 const result=await musicCatalog('123',true,async(url)=>{assert.equal(url.pathname,'/lookup');return Response.json({results:[track]});});assert.equal(result[0].trackId,123);
});
test('music search and song verification allow time for both bounded upstream attempts',()=>{
 const p=read('src/components/MusicStatus.tsx'),svc=read('src/services/workspace.ts'),tools=read('src/components/WorkspaceTools.tsx');assert.match(p,/c\.signal,50000/);assert.match(p,/ctrl\.current===c/);assert.match(p,/songDetails\(s\)/);assert.match(p,/enterKeyHint="search"/);assert.match(svc,/Music search timed out/);assert.match(tools,/body\.songId!=null\?50000:15000/);
});
