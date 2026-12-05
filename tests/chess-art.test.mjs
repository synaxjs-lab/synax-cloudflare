import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chessPieceUrl,sanPiece,chessPieceName} from '../shared/chess-art.ts';
test('all 12 versioned chess SVG assets exist and contain standalone vector artwork',()=>{
 for(const color of ['w','b']) for(const piece of ['p','n','b','r','q','k']){
  const url=chessPieceUrl(color,piece);assert.equal(url,`/chess/${color}${piece}.svg?v=19`);
  const svg=readFileSync(new URL('../public'+url.split('?')[0],import.meta.url),'utf8');
  assert.match(svg,/<svg[\s>]/i);assert.match(svg,/<(?:path|polygon|circle|ellipse|rect|g)[\s>]/i);
  assert.doesNotMatch(svg,/<script\b|<image\b|<foreignObject\b|\bonload=/i);
  assert.ok(chessPieceName[piece]);
 }
});
test('move-history symbols cover normal moves, captures, castling and promotion',()=>{
 for(const [san,expected] of [['e4','p'],['exd8=Q+','p'],['Nf3','n'],['Raxd1','r'],['Bxe6','b'],['Qh5+','q'],['Kf2','k'],['O-O','k'],['O-O-O','k']]) assert.equal(sanPiece(san),expected);
});
test('board, promotion, history, lobby and studio use the common local piece URL helper',()=>{
 for(const file of ['WorkspaceBoards.tsx','WorkspaceTools.tsx','PersonalStudio.tsx']){
  const source=readFileSync(new URL('../src/components/'+file,import.meta.url),'utf8');
  assert.match(source,/chessPieceUrl/);assert.doesNotMatch(source,/\/chess\//);
 }
});



test('bundled artwork matches source manifest', async()=>{
 const {createHash}=await import('node:crypto');
 const m=JSON.parse(readFileSync(new URL('../public/chess/SOURCE.json',import.meta.url),'utf8'));
 assert.equal(m.set,'Cburnett');
 assert.equal(Object.keys(m.assets).length,12);
 for(const [name,hash] of Object.entries(m.assets)) assert.equal(createHash('sha256').update(readFileSync(new URL('../public/chess/'+name,import.meta.url))).digest('hex'),hash);
});
