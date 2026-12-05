// Two-player Xiangqi. Positive pieces are Red (host), negative pieces Black.
export const XQ = {general:1,advisor:2,elephant:3,horse:4,chariot:5,cannon:6,soldier:7} as const;
const back=[5,4,3,2,1,2,3,4,5];
export function initialXiangqi():number[]{const b=Array(90).fill(0);for(let c=0;c<9;c++){b[c]=-back[c];b[81+c]=back[c];}for(const c of [1,7]){b[18+c]=-6;b[63+c]=6;}for(const c of [0,2,4,6,8]){b[27+c]=-7;b[54+c]=7;}return b;}
const inside=(i:number)=>Number.isInteger(i)&&i>=0&&i<90;
const palace=(r:number,c:number,s:number)=>c>=3&&c<=5&&(s===1?r>=7:r<=2);
const ownBank=(r:number,s:number)=>s===1?r>=5:r<=4;
function between(b:number[],r:number,c:number,tr:number,tc:number){if(r!==tr&&c!==tc)return -1;const dr=Math.sign(tr-r),dc=Math.sign(tc-c);let count=0;for(let y=r+dr,x=c+dc;y!==tr||x!==tc;y+=dr,x+=dc)if(b[y*9+x])count++;return count;}
function pseudo(b:number[],from:number,to:number):boolean {
 if(!inside(from)||!inside(to)||from===to||!b[from])return false;
 const p=b[from],s=Math.sign(p),target=b[to];if(Math.sign(target)===s)return false;
 const r=Math.floor(from/9),c=from%9,tr=Math.floor(to/9),tc=to%9,dr=tr-r,dc=tc-c,a=Math.abs(dr),d=Math.abs(dc);
 switch(Math.abs(p)){
 case 1:return (Math.abs(target)===1&&dc===0&&between(b,r,c,tr,tc)===0)||(a+d===1&&palace(tr,tc,s));
 case 2:return a===1&&d===1&&palace(tr,tc,s);
 case 3:return a===2&&d===2&&ownBank(tr,s)&&!b[(r+dr/2)*9+c+dc/2];
 case 4:return (a===2&&d===1&&!b[(r+Math.sign(dr))*9+c])||(a===1&&d===2&&!b[r*9+c+Math.sign(dc)]);
 case 5:return between(b,r,c,tr,tc)===0;
 case 6:return between(b,r,c,tr,tc)===(target?1:0);
 case 7:return (dr===-s&&dc===0)||(!ownBank(r,s)&&dr===0&&d===1);
 default:return false;
 }
}
export function inXiangqiCheck(b:number[],s:number):boolean {const king=b.indexOf(s);return king<0||b.some((p,i)=>Math.sign(p)===-s&&pseudo(b,i,king));}
export function legalXiangqi(b:number[],from:number,to:number,s:number):boolean {if(b.length!==90||Math.sign(b[from])!==s||!pseudo(b,from,to)||Math.abs(b[to])===1)return false;const n=b.slice();n[to]=n[from];n[from]=0;return !inXiangqiCheck(n,s);}
export function hasXiangqiMove(b:number[],s:number):boolean {for(let f=0;f<90;f++)if(Math.sign(b[f])===s)for(let t=0;t<90;t++)if(legalXiangqi(b,f,t,s))return true;return false;}
