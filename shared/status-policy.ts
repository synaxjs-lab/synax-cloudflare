export type LastSeenPrecision='exact'|'rounded';
export function visibleLastSeen(value:unknown):LastSeenPrecision{return value==='rounded'?'rounded':'exact';}
export function validLastSeen(value:unknown):value is LastSeenPrecision{return value==='exact'||value==='rounded';}
