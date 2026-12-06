import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {youtubeCatalog,maintainYoutubeMetadata} from '../worker/youtube-catalog.ts';
import {youtubeSong,storedSong,songUrl,songDetails,musicMetadataTtl} from '../shared/music-status.ts';
const KEY='test_key_for_mock_only_12345';
const a='ABCdef12345',b='ABCdef12346',c='ABCdef12347';
const item=(id=a,title='Example',extra={})=>({id,snippet:{categoryId:'10',liveBroadcastContent:'none',title,channelTitle:'Artist',publishedAt:'2026-01-01T00:00:00Z'},status:{privacyStatus:'public',embeddable:true},contentDetails:{duration:'PT3M21S'},...extra});
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('YouTube search requests strict music results then verifies details and preserves versions',async()=>{
 let count=0;const songs=await youtubeCatalog('Example & artist',false,KEY,async(url,opts)=>{
  count++;assert.equal(url.hostname,'www.googleapis.com');assert.equal(opts.redirect,'manual');assert.equal(url.searchParams.get('key'),KEY);
  if(url.pathname.endsWith('/search')){assert.equal(url.searchParams.get('safeSearch'),'strict');assert.equal(url.searchParams.get('videoCategoryId'),'10');assert.equal(url.searchParams.get('videoEmbeddable'),'true');assert.equal(url.searchParams.get('regionCode'),'IN');assert.equal(url.searchParams.get('q'),'Example & artist');return Response.json({items:[a,b,c,a].map(videoId=>({id:{videoId}}))});}
  assert.equal(url.searchParams.get('id'),[a,b,c].join(','));return Response.json({items:[item(a),item(b,'Example (Cover)'),item(c,'Age restricted',{contentDetails:{contentRating:{ytRating:'ytAgeRestricted'}}})]});
 });assert.equal(count,2);assert.deepEqual(songs.map(s=>s.trackId),[a,b]);assert.equal(songDetails(songs[0]),'2026 · 3:21');assert.equal(songs[0].provider,'youtube');
});
test('unavailable and non-music videos are rejected; provider URLs use only validated IDs',()=>{
 const song=youtubeSong(item());assert.equal(songUrl(song,true),`https://www.youtube-nocookie.com/embed/${a}?playsinline=1&rel=0`);assert.equal(songUrl(song),`https://www.youtube.com/watch?v=${a}`);
 assert.deepEqual(storedSong({...song,url:'https://invalid.example'}),song);assert.equal(storedSong({...song,trackId:'../evil'}),null);assert.equal(storedSong(song,song.verifiedAt+musicMetadataTtl),null);
 assert.equal(youtubeSong(item(a,'test',{status:{embeddable:false,privacyStatus:'public'}})),null);assert.equal(youtubeSong(item(a,'test',{contentDetails:{regionRestriction:{blocked:['IN']}}})),null);assert.equal(youtubeSong(item(a,'test',{snippet:{categoryId:'22'}})),null);
});
test('lookup validates only the selected ID and does not spend search quota',async()=>{
 const songs=await youtubeCatalog(a,true,KEY,async url=>{assert.equal(url.pathname,'/youtube/v3/videos');assert.equal(url.searchParams.get('id'),a);return Response.json({items:[item(b),item(a)]});});assert.deepEqual(songs.map(s=>s.trackId),[a]);
});
test('missing key, quota, upstream errors and deadlines give actionable safe errors',async()=>{
 await assert.rejects(youtubeCatalog('song',false,'',async()=>{throw Error('must not fetch');}),/YOUTUBE_API_KEY/);
 await assert.rejects(youtubeCatalog('song',false,KEY,async()=>Response.json({error:{errors:[{reason:'quotaExceeded'}]}},{status:403})),/quota reached/);
 await assert.rejects(youtubeCatalog('song',false,KEY,async()=>{throw new Error(KEY);}),e=>!e.message.includes(KEY)&&/connect to YouTube/.test(e.message));
 await assert.rejects(youtubeCatalog('song',false,KEY,async()=>new Promise(()=>{}),5),/timed out/);
});
test('daily metadata maintenance refreshes old songs and leaves other providers alone',async()=>{
 const now=Date.now(),old=JSON.stringify({...youtubeSong(item()),verifiedAt:now-26*86400000}),writes=[];
 const db={prepare(sql){return {all:async()=>({results:[{user_id:'person_1',song:old},{user_id:'person_2',song:'{"trackId":12,"albumId":13}'}]}),bind(...args){return {run:async()=>writes.push([sql,args])}}}}};
 await maintainYoutubeMetadata(db,KEY,now,async()=>Response.json({items:[item(a,'Refreshed')]}));assert.equal(writes.length,1);assert.match(writes[0][0],/UPDATE synax_music_status/);assert.equal(JSON.parse(writes[0][1][0]).title,'Refreshed');assert.equal(writes[0][1][2],old);
});
test('production route uses new provider; profile player remains visible and referrer is included',()=>{
 const route=read('worker/workspace.ts'),player=read('src/components/MusicStatus.tsx');assert.match(route,/youtubeCatalog\(q,false,env\.YOUTUBE_API_KEY\)/);assert.doesNotMatch(route,/from '\.\/music-catalog/);assert.match(route,/youtubeCatalog\(input\.songId,true,env\.YOUTUBE_API_KEY\)/);assert.match(player,/strict-origin-when-cross-origin/);assert.match(player,/allowFullScreen/);assert.match(player,/Open on \{provider\}/);assert.match(read('worker/index.ts'),/YOUTUBE_API_KEY\?: string/);
});
