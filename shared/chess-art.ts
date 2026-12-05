/** Local, versioned SVG assets; no network or external image provider. */
export type ChessPieceCode = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export const chessPieceName = {p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'} as const;
export function chessPieceUrl(color:'w'|'b',piece:ChessPieceCode):string {
  return `/chess/${color}${piece}.svg?v=19`;
}
/** SAN uses an uppercase initial for pieces, O-O for castling and no initial for pawns. */
export function sanPiece(san:string):ChessPieceCode {
  if (/^[O0]-[O0]/.test(san)) return 'k';
  const first=san.charAt(0);
  return /^[NBRQK]$/.test(first)?first.toLowerCase() as ChessPieceCode:'p';
}
