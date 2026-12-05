// Standard 15x15 Ludo. Track starts at the red entry square and runs clockwise.
export const track:number[][]=[[6,1],[6,2],[6,3],[6,4],[6,5],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],[0,8],[1,8],[2,8],[3,8],[4,8],[5,8],[6,9],[6,10],[6,11],[6,12],[6,13],[6,14],[7,14],[8,14],[8,13],[8,12],[8,11],[8,10],[8,9],[9,8],[10,8],[11,8],[12,8],[13,8],[14,8],[14,7],[14,6],[13,6],[12,6],[11,6],[10,6],[9,6],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0],[7,0],[6,0]];
export const safe=[0,8,13,21,26,34,39,47];
export const ludoFinish=(version?:number)=>version===2?56:57;
export const ludoLaneStart=(version?:number)=>version===2?51:52;
export const ludoCanMove=(position:number,die:number,version?:number)=>Number.isInteger(die)&&die>=1&&die<=6&&(position===-1?die===6:position>=0&&position<ludoFinish(version)&&position+die<=ludoFinish(version));
export const ludoTrackIndex=(side:number,v:number,version?:number)=>v>=0&&v<ludoLaneStart(version)?(v+side*26)%52:-1;
const home=(s:number,i:number)=>[s*9+1.5+Math.floor(i/2)*2,s*9+1.5+(i%2)*2];
export const tokenPosition=(s:number,i:number,v:number,version?:number):number[]=>{
 if(v<0)return home(s,i);
 const absolute=ludoTrackIndex(s,v,version);
 if(absolute>=0)return track[absolute];
 const offset=v-ludoLaneStart(version)+1;
 return [7,s===0?offset:14-offset];
};
