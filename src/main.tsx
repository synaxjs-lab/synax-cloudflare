import {StrictMode} from 'react';
import {MotionConfig} from 'motion/react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user" transition={{duration:0.22,ease:[0.22,1,0.36,1]}}><App /></MotionConfig>
  </StrictMode>,
);
