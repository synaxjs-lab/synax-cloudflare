import React, {useEffect} from 'react';
import {motion,useReducedMotion} from 'motion/react';
import type {ProfessionalLogo} from '../types';
interface CinematicIntroProps {
 person1:{name:string;logo:ProfessionalLogo}; person2:{name:string;logo:ProfessionalLogo};
 worldTitle?:string;worldSubtitle?:string;onComplete:()=>void;
}
export const CinematicIntro:React.FC<CinematicIntroProps> = ({worldTitle='SYNAX',worldSubtitle='Where Two Worlds Meet.',onComplete})=>{
 const reduced=useReducedMotion();
 useEffect(()=>{if(reduced){onComplete();return;}const timer=setTimeout(onComplete,1600);return ()=>clearTimeout(timer);},[onComplete,reduced]);
 return <motion.div id="cinematic-intro-stage" className="sx-intro" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:.25}}>
    <motion.img src="/synax-logo.svg" alt="SYNAX" width="80" height="80" initial={{opacity:0,scale:.94}} animate={{opacity:1,scale:1}} transition={{duration:.4}}/>
    <motion.div initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{delay:.12,duration:.4}}><h1>{worldTitle}</h1><p>{worldSubtitle}</p></motion.div>
    <button type="button" className="sx-secondary sx-intro-skip" onClick={onComplete}>Skip intro</button>
 </motion.div>;
};
