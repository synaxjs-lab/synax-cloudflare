// Preserve unchanged game objects so React can skip board rendering.
export function reconcileGames<T extends {kind:string;version:number}>(previous:T[],incoming:T[]):T[]{
 const byKind=new Map(previous.map(row=>[row.kind,row]));
 const next=incoming.map(row=>{const old=byKind.get(row.kind);return old&&old.version>=row.version?old:row;});
 return next.length===previous.length&&next.every((row,i)=>row===previous[i])?previous:next;
}
