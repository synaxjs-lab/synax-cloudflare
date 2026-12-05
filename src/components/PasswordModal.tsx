import React,{useState} from 'react';
import {motion} from 'motion/react';
import {ArrowLeft,ArrowRight,Eye,EyeOff,Loader2} from 'lucide-react';
import {LogoMark} from './LogoMark';
import type {ProfessionalLogo} from '../types';
interface PasswordModalProps {
 userId:'person_1'|'person_2';name:string;username:string;logo:ProfessionalLogo;
 onSubmit:(password:string)=>Promise<void>;onBack:()=>void;
}
export const PasswordModal:React.FC<PasswordModalProps> = ({userId,name,username,logo,onSubmit,onBack})=>{
 const [password,setPassword]=useState(''),[visible,setVisible]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function submit(e:React.FormEvent){e.preventDefault();if(!password||busy)return;setError('');setBusy(true);try{await onSubmit(password);setPassword('');}catch(e:any){setError(e?.message||'Unable to sign in. Try again.');}finally{setBusy(false);}}
 return <motion.main id="password-auth-view" className="sx-auth" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-6}}>
  <section className="sx-auth-card">
   <div className="sx-auth-top"><button type="button" className="sx-secondary" onClick={onBack}><ArrowLeft size={16}/> Back</button><span className="sx-muted">Account {userId==='person_1'?'01':'02'}</span></div>
   <LogoMark logo={logo} size="lg" glow={false}/>
   <h1>Welcome, {name}</h1><p className="sx-muted">@{username}</p>
   <form onSubmit={submit} className="sx-auth-form">
    <label htmlFor="auth-private-key-input">Password</label>
    <div className="sx-password-field"><input id="auth-private-key-input" autoFocus autoComplete="current-password" type={visible?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} required maxLength={72}/><button type="button" aria-label={visible?'Hide password':'Show password'} onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button></div>
    {error&&<p role="alert" className="sx-error">{error}</p>}
    <motion.button id="enter-synax-submit-btn" type="submit" className="sx-primary" disabled={busy||!password} whileTap={{scale:.98}}>{busy?<><Loader2 className="animate-spin" size={16}/> Signing in…</>:<>Sign in <ArrowRight size={16}/></>}</motion.button>
   </form>
  </section>
 </motion.main>;
};
