export const MEMORY_LIMIT=100*1024*1024;
export const CHUNK=16384;
export const WINDOW_BYTES=1024*1024;
export const validTransferSize=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0;
