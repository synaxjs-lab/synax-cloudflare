export const clockOptions=[0,3,5,10,15,30] as const;
export type ChessClock={minutes:number;remaining:[number,number];startedAt:number|null};
export const makeClock=(minutes:number):ChessClock=>({minutes,remaining:[minutes*60000,minutes*60000],startedAt:null});
export const clockLeft=(clock:ChessClock,side:number,now:number,runningSide:number)=>Math.max(0,clock.remaining[side]-(clock.startedAt!==null&&side===runningSide?Math.max(0,now-clock.startedAt):0));
export function clockAfterMove(clock:ChessClock,side:number,now:number,ended=false):ChessClock {const remaining:[number,number]=[...clock.remaining];remaining[side]=clockLeft(clock,side,now,side);return {...clock,remaining,startedAt:ended?null:now};}
