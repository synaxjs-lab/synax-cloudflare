import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Lock, Play, Shield } from 'lucide-react';
import { LogoMark } from './LogoMark';
import type { ProfessionalLogo } from '../types';

type Identity = {id: 'person_1'|'person_2'; name:string; username:string; logo:ProfessionalLogo; isLocked?:boolean; bio?:string};
interface IdentitySelectProps {
  person1:Identity; person2:Identity;
  worldTitle?:string; worldSubtitle?:string;
  onSelect:(id:Identity['id'])=>void;
  onOpenAdmin:()=>void; onReplayIntro:()=>void;
  onHoverRealm?:(side:'left'|'right'|null)=>void;
}
export const IdentitySelect:React.FC<IdentitySelectProps> = ({
  person1,person2,worldTitle='SYNAX',worldSubtitle='Where Two Worlds Meet.',
  onSelect,onOpenAdmin,onReplayIntro,onHoverRealm
}) => (
  <motion.div id="identity-select-view" className="sx-entry" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}>
    <header className="sx-entry-header">
      <a href="/" className="sx-brand"><img src="/synax-logo.svg" alt="" width="32" height="32"/><span>SYNAX</span></a>
      <button type="button" onClick={onOpenAdmin} className="sx-secondary"><Shield size={16}/> <span>Admin</span></button>
    </header>
    <main className="sx-entry-main">
      <motion.div className="sx-entry-copy" initial={{opacity:0,y:10}} animate={{opacity:1,y:0}}>
        <p className="sx-kicker"><span className="sx-status-dot"/> Private workspace</p>
        <h1>{worldTitle}</h1>
        <p className="sx-subtitle">{worldSubtitle}</p>
        <h2>Choose your account</h2>
      </motion.div>
      <div className="sx-identities">
        {[person1,person2].map((person,i)=>(
          <motion.button key={person.id} id={`select-person-${i+1}-realm`} type="button"
            className="sx-identity" disabled={person.isLocked}
            aria-label={`${person.name}, account ${i+1}${person.isLocked?', locked':''}`}
            initial={{opacity:0,y:10}} animate={{opacity:1,y:0}}
            transition={{delay:0.08+i*0.06,duration:0.36}}
            whileTap={person.isLocked?undefined:{scale:0.98}}
            onClick={()=>onSelect(person.id)}
            onMouseEnter={()=>onHoverRealm?.(i===0?'left':'right')}
            onMouseLeave={()=>onHoverRealm?.(null)}>
            <div className="sx-account-meta"><span>Account 0{i+1}</span><span>@{person.username}</span></div>
            <LogoMark logo={person.logo} size="xl" glow={false}/>
            <div className="sx-account-name">{person.name}</div>
            <div className="sx-account-action">{person.isLocked?<><Lock size={16}/> Locked</>:<>Continue <ArrowRight size={16}/></>}</div>
          </motion.button>
        ))}
      </div>
      <p className="sx-account-note"><Lock size={14}/> Access is limited to the two authorized accounts.</p>
    </main>
    <footer className="sx-entry-footer"><span>SYNAX / Private messaging</span><button type="button" className="sx-secondary" onClick={onReplayIntro}><Play size={14}/> Replay intro</button></footer>
  </motion.div>
);
