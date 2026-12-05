export const EMOTES=['❤️','✨','🌙','🔥','😊','🤍','⭐','🌸','💫','🌿','☕','🌌','🦋','🎈','🎉','👏','🙌','👀','🥺','🫂','😂','👍','😮','😢','🎮','🏆','🤝','💡','📚','✅','😎','🎯','💜','💙','💚','💛','🫶','🤔','😴','🐱','🌈','🎵','🚀','🧩','♟️','🎲','🍀','💯'] as const;
export type Preferences={board:'classic'|'ocean'|'walnut'|'slate';density:'comfortable'|'compact';text:'normal'|'large';bubble:'rounded'|'square';motion:boolean;sound:boolean;dim:number;favorites:string[]};
export const defaults:Preferences={board:'classic',density:'comfortable',text:'normal',bubble:'rounded',motion:true,sound:true,dim:48,favorites:['❤️','✨','🌙','🔥','😊','🤍']};
export function normalizePreferences(input:unknown):Preferences{
 const x=input&&typeof input==='object'&&!Array.isArray(input)?input as Record<string,unknown>:{};
 const favorites=Array.isArray(x.favorites)?Array.from(new Set(x.favorites.filter(v=>typeof v==='string'&&(EMOTES as readonly string[]).includes(v)))).slice(0,6):defaults.favorites;
 return {board:typeof x.board==='string'&&['classic','ocean','walnut','slate'].includes(x.board)?x.board as Preferences['board']:defaults.board,density:x.density==='compact'?'compact':'comfortable',text:x.text==='large'?'large':'normal',bubble:x.bubble==='square'?'square':'rounded',motion:typeof x.motion==='boolean'?x.motion:true,sound:typeof x.sound==='boolean'?x.sound:true,dim:typeof x.dim==='number'&&Number.isFinite(x.dim)?Math.min(85,Math.max(20,Math.round(x.dim))):48,favorites:favorites.length?favorites:defaults.favorites.slice()};
}
export function normalizeActivity(value:unknown):string|null{
 if(typeof value!=='string'||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value))return null;
 const clean=value.trim();return Array.from(clean).length<=40&&new TextEncoder().encode(clean).length<=160?clean:null;
}
export function isRecord(value:unknown):value is Record<string,unknown>{return !!value&&typeof value==='object'&&!Array.isArray(value);}

export function validReaction(value:unknown):value is string{return typeof value==='string'&&(EMOTES as readonly string[]).includes(value);}
