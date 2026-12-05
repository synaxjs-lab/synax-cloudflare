import type {D1DatabaseLike} from './d1-rest.ts';
import {APPROVAL_TIMEOUT,validTransferMeta,attachmentKind} from '../shared/transfer-policy.ts';
type Meta={id:string;name:string;mime:string;size:number;mode:'direct'|'stored'};
export async function requestApproval(db:D1DatabaseLike,user:string,d:Meta,now:number){
 if(!validTransferMeta(d))return false;
 await db.prepare('DELETE FROM synax_transfer_approvals WHERE expires_at <= ?').bind(now).run();
 const r=await db.prepare("INSERT INTO synax_transfer_approvals(id,sender,name,mime,bytes,mode,state,expires_at) VALUES(?,?,?,?,?,?,'pending',?) ON CONFLICT(id) DO NOTHING").bind(d.id,user,d.name,d.mime,d.size,d.mode,now+APPROVAL_TIMEOUT).run();
 return r.meta?.changes===1;
}
export async function approveTransfer(db:D1DatabaseLike,user:string,d:Meta,now:number){
 const r=await db.prepare("UPDATE synax_transfer_approvals SET state='approved',expires_at=? WHERE id=? AND sender<>? AND state='pending' AND expires_at>? AND name=? AND mime=? AND bytes=? AND mode=?").bind(now+600000,d.id,user,now,d.name,d.mime,d.size,d.mode).run();
 return r.meta?.changes===1;
}
export async function canNegotiate(db:D1DatabaseLike,user:string,d:Meta,kind:'offer'|'answer',now:number){
 const row=await db.prepare("SELECT sender FROM synax_transfer_approvals WHERE id=? AND mode='direct' AND state='approved' AND expires_at>? AND name=? AND mime=? AND bytes=?").bind(d.id,now,d.name,d.mime,d.size).first<{sender:string}>();
 return !!row&&(kind==='offer'?row.sender===user:row.sender!==user);
}
export async function cancelTransfer(db:D1DatabaseLike,id:string){
 await db.prepare("UPDATE synax_transfer_approvals SET state='cancelled' WHERE id=? AND state IN ('pending','approved')").bind(id).run();
}
export async function claimStoredTransfer(db:D1DatabaseLike,user:string,id:string,name:string,mime:string,size:number,now:number){
 if(!/^[a-f0-9-]{36}$/.test(id))return false;
 const row=await db.prepare("SELECT mime FROM synax_transfer_approvals WHERE id=? AND sender=? AND name=? AND bytes=? AND mode='stored' AND state='approved' AND expires_at>?").bind(id,user,name,size,now).first<{mime:string}>();
 if(!row||attachmentKind(row.mime,name)!==attachmentKind(mime,name))return false;
 const r=await db.prepare("UPDATE synax_transfer_approvals SET state='uploading' WHERE id=? AND sender=? AND state='approved' AND expires_at>?").bind(id,user,now).run();
 return r.meta?.changes===1;
}
export async function finishStoredTransfer(db:D1DatabaseLike,id:string,success:boolean){
 await db.prepare("UPDATE synax_transfer_approvals SET state=? WHERE id=? AND state='uploading'").bind(success?'consumed':'cancelled',id).run();
}
