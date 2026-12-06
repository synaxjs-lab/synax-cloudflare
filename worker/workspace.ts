import { normalizeActivity,isRecord } from '../shared/personalization.ts';
import {clockOptions,makeClock,clockLeft,clockAfterMove,type ChessClock} from '../shared/chess-clock.ts';
import { storedSong,youtubeId } from '../shared/music-status.ts';
import { youtubeCatalog } from './youtube-catalog.ts';
import { Chess } from 'chess.js';
import { validSessionToken, isSessionValid, safeMediaPath } from './security.ts';
import { timeFor } from './native-login.ts';
import { kinds, newGame, playGame, opponent, type Game, type Kind, type Player } from './workspace-games.ts';
const json=(data:any,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
const presets=['stars','nebula','aurora','twilight','midnight','crimson'];
const bgResult=(r:any)=>({backgroundType:r?.background_type==='image'?'image':'preset',backgroundValue:r?.background_value||'stars',updatedAt:Number(r?.background_updated_at||0),updatedBy:r?.updated_by||null});
export async function handleWorkspace(request:Request, env:any, ctx?:ExecutionContext):Promise<Response>{
 const url=new URL(request.url); const origin=request.headers.get('Origin');
 if(origin&&origin!==url.origin)return json({error:'Forbidden origin.'},403);
 const path=url.pathname, db=env.SYNAX_DB, now=Date.now();
 const token=request.headers.get('Authorization')?.replace(/^Bearer /,'');
 if(!validSessionToken(token))return json({error:'Sign in again.'},401);
 try{
 const session=await db.prepare('SELECT * FROM synax_sessions WHERE token=?').bind(token).first();
 if(!isSessionValid(session,now)||!['person_1','person_2'].includes(session.user_id))return json({error:'Session unavailable.'},401);
 const user:Player=session.user_id, other=opponent(user);
 const row=await db.prepare("SELECT state FROM synax_state WHERE id='main'").first();
 const state=JSON.parse(row?.state||'null'), profile=state?.users?.[user], settings=state?.settings;
 if(!profile||!settings||profile.isLocked)return json({error:'Account unavailable.'},403);
 const usage=await db.prepare('SELECT * FROM synax_user_usage WHERE user_id=?').bind(user).first();
 if(!usage)return json({error:'Usage unavailable.'},503);
 const expired=timeFor(profile,settings,usage,now).isExpired;
 if(expired && (settings.restrictionsOnExpire?.lockSession||settings.restrictionsOnExpire?.disableMessaging!==false))return json({error:'Session time expired.'},403);
 const method=request.method;
 if(path==='/api/workspace/music/search'&&method==='GET'){
  const q=(url.searchParams.get('q')||'').trim();if(q.length<2||q.length>100)return json({error:'Enter 2–100 characters.'},400);
  try{return json({songs:await youtubeCatalog(q,false,env.YOUTUBE_API_KEY)});}catch(e){return json({error:e instanceof Error&&e.name==='CatalogFailure'?e.message:'Music catalog temporarily unavailable. Try again.'},503);}
 }
 const songFromRow=(row:any)=>{try{return storedSong(JSON.parse(row?.song||'null'));}catch{return null;}};
 const statusChanged=(status:any)=>{try{if(ctx&&env.SYNAX_REALTIME_HUB){const hub=env.SYNAX_REALTIME_HUB.get(env.SYNAX_REALTIME_HUB.idFromName('main'));ctx.waitUntil(hub.fetch('https://internal/broadcast',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'workspace:status_changed',userId:user,status})}).catch(()=>{}));}}catch{}};
 
 if(path==='/api/workspace/background/image'&&method==='GET'){
  const bg=await db.prepare("SELECT * FROM synax_chat_settings WHERE chat_id='private'").first();
  if(bg?.background_type!=='image'||!safeMediaPath(bg.background_value))return json({error:'No shared image.'},404);
  const media=await env.SYNAX_MEDIA.getWithMetadata(bg.background_value.split('/').pop(),'arrayBuffer');
  if(!media?.value)return json({error:'Image expired. Upload it again.'},404);
  const mime=String(media.metadata?.mime||'');
  if(!/^image\/(jpeg|png|webp|gif|avif)$/.test(mime))return json({error:'Invalid image.'},415);
  return new Response(media.value,{headers:{'content-type':mime,'cache-control':'private, no-store','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; sandbox"}});
 }
 if(path==='/api/workspace/background/upload'&&method==='POST'){
  if(settings.featuresEnabled?.imageSharing===false)return json({error:'Image sharing disabled.'},403);
  const mime=request.headers.get('content-type')||'';
  if(!/^image\/(jpeg|png|webp)$/.test(mime))return json({error:'Choose a JPG, PNG or WebP image.'},415);
  const reader=request.body?.getReader();if(!reader)return json({error:'Image missing.'},400);
  let length=0; const chunks:Uint8Array[]=[];
  try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>1500000){await reader.cancel();return json({error:'Image must be under 1.5 MB.'},413);}chunks.push(value);}}finally{reader.releaseLock();}
  const bytes=new Uint8Array(length);let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.length;}
  if(length<12)return json({error:'Invalid image.'},400);
  const valid=mime==='image/jpeg'?bytes[0]===255&&bytes[1]===216:mime==='image/png'?bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71: String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP';
  if(!valid)return json({error:'Invalid image.'},400);
  const id=crypto.randomUUID();
  const reserve=await db.prepare('INSERT INTO synax_media_reservations(id,bytes,expires_at) SELECT ?,?,? WHERE (SELECT COALESCE(SUM(bytes),0) FROM synax_media_reservations WHERE expires_at>?) + ? <= 300000000').bind(id,length,now+31*86400000,now,length).run();
  if(!reserve.meta.changes)return json({error:'Free media quota reached.'},429);
  await env.SYNAX_MEDIA.put(id,bytes,{expirationTtl:30*86400,metadata:{mime,name:'chat-background'}});
  const value='/api/media/'+id;
  await db.prepare("INSERT INTO synax_chat_settings(chat_id,background_type,background_value,background_updated_at,updated_by,updated_at) VALUES('private','image',?,?,?,?) ON CONFLICT(chat_id) DO UPDATE SET background_type=excluded.background_type,background_value=excluded.background_value,background_updated_at=excluded.background_updated_at,updated_by=excluded.updated_by,updated_at=excluded.updated_at").bind(value,now,user,new Date(now).toISOString()).run();
  return json(bgResult({background_type:'image',background_value:value,background_updated_at:now,updated_by:user}));
 }
 if(path==='/api/workspace/status'&&method==='GET'){
  const result=await db.prepare('SELECT s.*,m.song FROM synax_workspace_status s LEFT JOIN synax_music_status m ON m.user_id=s.user_id WHERE s.user_id IN (?,?)').bind(user,other).all();
  const def={activity:'',privacy:'rounded',focus_until:0,updated_at:0};
  const visible=(x:any)=>({activity:x.activity,privacy:'rounded',focus_until:x.focus_until,updated_at:x.updated_at,song:songFromRow(x)});
  const mine=visible(result.results.find((x:any)=>x.user_id===user)||def), partner=visible(result.results.find((x:any)=>x.user_id===other)||def);
  const bg=await db.prepare("SELECT * FROM synax_chat_settings WHERE chat_id='private'").first();
  return json({mine,partner,background:bgResult(bg),serverTime:now});
 }
 if(method!=='POST'&&method!=='GET')return json({error:'Method not allowed.'},405);
 let input:any={};if(method==='POST'){
  const reader=request.body?.getReader();if(!reader)return json({error:'Body required.'},400);
  let size=0,text='';const dec=new TextDecoder();
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>4096){await reader.cancel();return json({error:'Request too large.'},413);}text+=dec.decode(value,{stream:true});}input=JSON.parse(text+dec.decode());if(!isRecord(input))return json({error:'Invalid request.'},400);}catch{return json({error:'Invalid request.'},400);}finally{reader.releaseLock();}
 }
 if(path==='/api/workspace/background/preset'&&method==='POST'){
  if(!presets.includes(input.backgroundId))return json({error:'Invalid preset.'},400);
  await db.prepare("INSERT INTO synax_chat_settings(chat_id,background_type,background_value,background_updated_at,updated_by,updated_at) VALUES('private','preset',?,?,?,?) ON CONFLICT(chat_id) DO UPDATE SET background_type=excluded.background_type,background_value=excluded.background_value,background_updated_at=excluded.background_updated_at,updated_by=excluded.updated_by,updated_at=excluded.updated_at").bind(input.backgroundId,now,user,new Date(now).toISOString()).run();
  return json(bgResult({background_type:'preset',background_value:input.backgroundId,background_updated_at:now,updated_by:user}));
 }
 if(path==='/api/workspace/status'&&method==='POST'){
  const old=await db.prepare('SELECT * FROM synax_workspace_status WHERE user_id=?').bind(user).first();
  const activity=normalizeActivity(input.activity??old?.activity??''), privacy='rounded';
  if(activity===null)return json({error:'Invalid status.'},400);
  const duration=input.focusMinutes;
  if(duration!==undefined&&(!Number.isInteger(duration)||duration<0||duration>180))return json({error:'Focus duration must be 1–180 minutes, or zero to stop.'},400);
  const focus=duration===undefined?Number(old?.focus_until||0):duration===0?0:now+duration*60000;
  let song=songFromRow(await db.prepare('SELECT song FROM synax_music_status WHERE user_id=?').bind(user).first());
  if(input.songId!==undefined){
   if(input.songId===null)song=null;
   else if(song?.trackId===input.songId&&song.provider!=='youtube'){/* Preserve an already saved legacy Apple song without searching Apple. */}
   else {if(!youtubeId(input.songId))return json({error:'Choose a song from YouTube search.'},400);
    if(song?.trackId!==input.songId||!song.verifiedAt||now-song.verifiedAt>=86400000){try{song=(await youtubeCatalog(input.songId,true,env.YOUTUBE_API_KEY)).find(s=>s.trackId===input.songId)||null;}catch(e){return json({error:e instanceof Error&&e.name==='CatalogFailure'?e.message:'Unable to verify song. Please retry.'},503);}if(!song)return json({error:'Song unavailable or cannot be embedded.'},400);}}
  }
  const stamp=Date.now();
  const statements=[db.prepare('INSERT INTO synax_workspace_status(user_id,activity,privacy,focus_until,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET activity=excluded.activity,privacy=excluded.privacy,focus_until=excluded.focus_until,updated_at=excluded.updated_at').bind(user,activity,privacy,focus,stamp)];
  if(input.songId!==undefined)statements.push(song?db.prepare('INSERT INTO synax_music_status(user_id,song) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET song=excluded.song').bind(user,JSON.stringify(song)):db.prepare('DELETE FROM synax_music_status WHERE user_id=?').bind(user));
  await db.batch(statements);
  const mine={activity,privacy,focus_until:focus,updated_at:stamp,song};statusChanged(mine);
  return json({mine,serverTime:stamp});
 }
 if(path==='/api/workspace/games'){
  if(settings.featuresEnabled?.messages===false)return json({error:'Chat features are disabled.'},403);
  if(method==='GET'){const rs=await db.prepare('SELECT kind,version,state FROM synax_workspace_games').all();return json({serverTime:now,games:rs.results.map((r:any)=>({kind:r.kind,version:r.version,game:JSON.parse(r.state)}))});}
  const kind:Kind=input.kind;if(!kinds.includes(kind))return json({error:'Unknown game.'},400);
  const r=await db.prepare('SELECT version,state FROM synax_workspace_games WHERE kind=?').bind(kind).first();
  const version=Number(r?.version||0);if(input.version!==version)return json({error:'Game changed. Refreshing.'},409);
  const game:(Game & {clock?:ChessClock})|null=r?JSON.parse(r.state):null;let next:Game & {clock?:ChessClock};
  try{
   if(input.type==='invite'){if(game&&game.phase!=='ended')throw new Error();next=newGame(kind,user);if(kind==='chess'){const minutes=input.minutes??0;if(!clockOptions.includes(minutes))throw new Error();if(minutes)next.clock=makeClock(minutes);}}
   else if(game&&kind==='chess'&&game.phase==='playing'&&game.clock&&clockLeft(game.clock,game.turn===game.host?0:1,now,game.turn===game.host?0:1)<=0&&(input.type==='move'||input.type==='timeout'||input.type==='offerDraw'||input.type==='acceptDraw'||input.type==='declineDraw')){
    next={...game,phase:'ended',winner:opponent(game.turn),clock:clockAfterMove(game.clock,game.turn===game.host?0:1,now,true)};
   }
   else if(game&&kind==='chess'&&input.type==='move'){
    if(game.phase!=='playing'||game.turn!==user||game.moves.length>=600)throw new Error();
    const chess=new Chess(game.fen);
    const move=chess.move({from:input.from,to:input.to,promotion:input.promotion||'q'});
    const position=chess.fen().split(' ').slice(0,4).join(' '); const positions=[...((game as any).positions||[game.fen.split(' ').slice(0,4).join(' ')]),position];
    next={...game,drawOffer:null,moves:[...game.moves,move.san],fen:chess.fen(),turn:opponent(user),positions,lastMove:{from:move.from,to:move.to}} as Game;
    if(chess.isGameOver()){next.phase='ended';next.winner=chess.isCheckmate()?user:'draw';}
    else if(positions.filter(x=>x===position).length>=3||next.moves.length>=600){next.phase='ended';next.winner='draw';}
    if(game.clock)next.clock=clockAfterMove(game.clock,game.turn===game.host?0:1,now,next.phase==='ended');
   }else if(game){next=playGame(game,user,input);if(game.clock&&game.kind==='chess'){if(input.type==='accept')next.clock={...game.clock,startedAt:now};else if(next.phase==='ended')next.clock=clockAfterMove(game.clock,game.turn===game.host?0:1,now,true);}}else throw new Error();
  }catch{return json({error:'Illegal or unavailable game action.'},400);}
  const result=r?await db.prepare('UPDATE synax_workspace_games SET state=?,version=version+1,updated_at=? WHERE kind=? AND version=?').bind(JSON.stringify(next),now,kind,version).run():await db.prepare('INSERT INTO synax_workspace_games(kind,version,state,updated_at) VALUES(?,1,?,?) ON CONFLICT(kind) DO NOTHING').bind(kind,JSON.stringify(next),now).run();
  if(!result.meta.changes)return json({error:'Game changed. Refreshing.'},409);
  // A realtime hint removes the normal 5-second opponent polling delay.
  // Canonical state is still fetched with authenticated workspace permissions.
  if(ctx&&env.SYNAX_REALTIME_HUB){
    const hub=env.SYNAX_REALTIME_HUB.get(env.SYNAX_REALTIME_HUB.idFromName('main'));
    ctx.waitUntil(hub.fetch('https://internal/broadcast',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'workspace:game_changed',kind,version:version+1})}).catch(()=>{}));
  }
  return json({kind,version:version+1,game:next,serverTime:now});
 }
 return json({error:'Not found.'},404);
 }catch(error){console.error('SYNAX workspace request failed',error instanceof Error?error.name:'Error');return json({error:'Workspace service temporarily unavailable.'},503);}
}
