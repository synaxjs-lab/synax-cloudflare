// Four by four dots, 24 edges, nine boxes. Entries are 0 (empty), 1 or 2 (owner).
export const DOTS=4;
export const EDGE_COUNT=24;
export const BOX_COUNT=9;
export const DOTS_BOARD_SIZE=EDGE_COUNT+BOX_COUNT;
export function boxEdges(box:number):number[]{
 const r=Math.floor(box/3),c=box%3;
 return [r*3+c,(r+1)*3+c,12+r*4+c,12+r*4+c+1];
}
export function dotsScore(board:number[],owner:number):number{
 return board.slice(EDGE_COUNT,DOTS_BOARD_SIZE).filter(v=>v===owner).length;
}
export function drawEdge(board:number[],edge:number,owner:number):{board:number[];claimed:number;finished:boolean}{
 if(board.length!==DOTS_BOARD_SIZE||!Number.isInteger(edge)||edge<0||edge>=EDGE_COUNT||board[edge]!==0||![1,2].includes(owner))throw new Error('Invalid edge.');
 const next=board.slice();next[edge]=owner;let claimed=0;
 for(let i=0;i<BOX_COUNT;i++)if(!next[EDGE_COUNT+i]&&boxEdges(i).every(e=>next[e]!==0)){next[EDGE_COUNT+i]=owner;claimed++;}
 return {board:next,claimed,finished:next.slice(EDGE_COUNT).every(Boolean)};
}
