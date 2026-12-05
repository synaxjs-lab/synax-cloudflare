import {chessPieceUrl,type ChessPieceCode} from '../../shared/chess-art';
import React from 'react';
import {EMOTES,defaults,normalizePreferences,type Preferences} from '../../shared/personalization';
export function PersonalStudio({value,onChange}:{value:Preferences;onChange:(p:Preferences)=>void}){
 const update=(patch:Partial<Preferences>)=>onChange(normalizePreferences({...value,...patch}));
 const toggle=(emoji:string)=>{const next=value.favorites.includes(emoji)?value.favorites.filter(x=>x!==emoji):[...value.favorites,emoji].slice(-6);if(next.length)update({favorites:next});};
 return <details className="sx-personal-studio"><summary><strong>Personal studio</strong><small>Appearance, expressions & accessibility</small></summary>
 <div className="sx-studio-body">
 <label>Chess board<select value={value.board} onChange={e=>update({board:e.target.value as Preferences['board']})}><option value="classic">Classic green</option><option value="ocean">Ocean blue</option><option value="walnut">Walnut</option><option value="slate">Slate</option></select></label>
 <div className={'sx-board-sample sample-'+value.board} aria-hidden="true">{Array.from({length:8},(_,i)=><span key={i} className={(i+Math.floor(i/4))%2?'dark':'light'}><img src={chessPieceUrl(i<4?'b':'w',(['r','n','b','k','p','q','n','r'] as ChessPieceCode[])[i])} alt=""/></span>)}</div>
 <label>Message spacing<select value={value.density} onChange={e=>update({density:e.target.value as Preferences['density']})}><option value="comfortable">Comfortable</option><option value="compact">Compact</option></select></label>
 <label>Message text<select value={value.text} onChange={e=>update({text:e.target.value as Preferences['text']})}><option value="normal">Standard</option><option value="large">Large</option></select></label>
 <label>Bubble shape<select value={value.bubble} onChange={e=>update({bubble:e.target.value as Preferences['bubble']})}><option value="rounded">Soft rounded</option><option value="square">Soft square</option></select></label>
 <label>Wallpaper shade <strong>{value.dim}%</strong><input type="range" min="20" max="85" value={value.dim} onChange={e=>update({dim:+e.target.value})}/></label>
 <label className="sx-studio-toggle"><input type="checkbox" checked={value.motion} onChange={e=>update({motion:e.target.checked})}/> Chat animation effects</label>
 <label className="sx-studio-toggle"><input type="checkbox" checked={value.sound} onChange={e=>update({sound:e.target.checked})}/> Message sounds</label>
 <h4>Favorite reactions</h4><p>Pick up to six. Adding a seventh replaces the oldest. At least one stays selected.</p>
 <div className="sx-emote-grid">{EMOTES.map(e=><button type="button" key={e} aria-pressed={value.favorites.includes(e)} className={value.favorites.includes(e)?'active':''} onClick={()=>toggle(e)}>{e}</button>)}</div>
 <button type="button" className="sx-tool-button" onClick={()=>onChange(normalizePreferences(defaults))}>Reset personal preferences</button><p>Saved on this device for your account. Shared wallpaper and admin settings are not changed.</p></div></details>;
}
