import React,{useEffect,useState} from 'react';
import {AnimatePresence,motion} from 'motion/react';
import {Shield,Eye,EyeOff,X,ArrowRight,Loader2} from 'lucide-react';
import {ApiService} from '../services/api';
interface AdminLoginModalProps {isOpen:boolean;onClose:()=>void;onSuccess:()=>void;}
export const AdminLoginModal:React.FC<AdminLoginModalProps>=({isOpen,onClose,onSuccess})=>{
 const [password,setPassword]=useState(''),[visible,setVisible]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{if(!isOpen){setPassword('');setVisible(false);setError('');}},[isOpen]);
 async function submit(e:React.FormEvent){e.preventDefault();if(!password||busy)return;setError('');setBusy(true);try{await ApiService.adminLogin(password);setPassword('');onSuccess();}catch(e:any){setError(e?.message||'Unable to sign in.');}finally{setBusy(false);}}
 return <AnimatePresence>{isOpen&&<motion.div className="sx-modal" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} onKeyDown={e=>{if(e.key==='Escape'&&!busy)onClose();}}>
  <motion.section role="dialog" aria-modal="true" aria-labelledby="sx-admin-title" className="sx-auth-card" initial={{y:10,opacity:0}} animate={{y:0,opacity:1}} exit={{y:6,opacity:0}}>
   <div className="sx-auth-top"><span className="sx-admin-icon"><Shield size={24}/></span><button type="button" className="sx-secondary" disabled={busy} onClick={onClose} aria-label="Close administrator login"><X size={18}/></button></div>
   <h1 id="sx-admin-title">Administrator</h1><p className="sx-muted">Manage accounts, settings and access.</p>
   <form onSubmit={submit} className="sx-auth-form"><label htmlFor="sx-admin-password">Admin password</label><div className="sx-password-field"><input id="sx-admin-password" autoFocus autoComplete="current-password" type={visible?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} maxLength={72} required/><button type="button" aria-label={visible?'Hide password':'Show password'} onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button></div>
    {error&&<p role="alert" className="sx-error">{error}</p>}
    <motion.button type="submit" className="sx-primary" disabled={busy||!password} whileTap={{scale:.98}}>{busy?<><Loader2 size={16} className="animate-spin"/> Signing in…</>:<>Open admin portal <ArrowRight size={16}/></>}</motion.button>
   </form>
  </motion.section>
 </motion.div>}</AnimatePresence>;
};
