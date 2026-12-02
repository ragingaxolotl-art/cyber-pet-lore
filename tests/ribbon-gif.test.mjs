import test from 'node:test';
import assert from 'node:assert/strict';
import {createGIF,indexFrame,makePalette} from '../site/ribbons/studio/gif-export.mjs';
test('GIF palette reserves transparent zero and retains opaque dark pixels',()=>{
 const histogram=new Uint32Array(32768);histogram[0]=20;histogram[31744]=30;
 const palette=makePalette(histogram);assert.ok(palette.length<=256);
 assert.deepEqual([...indexFrame(new Uint8Array([0,0,0,255,255,0,0,0,255,0,0,255]),palette)],[1,0,2]);
 assert.equal(makePalette(new Uint32Array(32768)).length,2);
});
test('GIF frame timing totals four seconds, looping and disposal clear previous frames',async()=>{
 const encoder=createGIF(2,2,[[0,0,0],[255,0,0]],12);
 for(let i=0;i<48;i++)encoder.addFrame(new Uint8Array([1,0,0,1]));
 const blob=encoder.finish(),data=new Uint8Array(await blob.arrayBuffer());
 assert.equal(blob.type,'image/gif');assert.equal(new TextDecoder().decode(data.slice(0,6)),'GIF89a');
 assert.equal(new TextDecoder().decode(data.slice(784,795)),'NETSCAPE2.0');
 let offset=800,count=0,duration=0;
 while(data[offset]!==59){assert.deepEqual([...data.slice(offset,offset+4)],[33,249,4,9]);duration+=data[offset+4]+256*data[offset+5];assert.equal(data[offset+6],0);offset+=8;assert.equal(data[offset],44);offset+=11;while(data[offset])offset+=1+data[offset];offset++;count++;}
 assert.equal(count,48);assert.equal(duration,400);assert.equal(offset,data.length-1);
 assert.throws(()=>encoder.finish());
});
test('GIF rejects mismatched frames and empty exports',()=>{
 const encoder=createGIF(2,2,[[0,0,0],[255,255,255]]);
 assert.throws(()=>encoder.addFrame(new Uint8Array(3)));assert.throws(()=>encoder.finish());
 assert.throws(()=>createGIF(0,2,[[0,0,0],[255,255,255]]));
});
test('published editor keeps its current release tag and envelope search link',async()=>{
 const {readFile}=await import('node:fs/promises');
 const html=await readFile(new URL('../site/ribbons/studio/index.html',import.meta.url),'utf8');
 const script=await readFile(new URL('../site/ribbons/studio/studio.mjs',import.meta.url),'utf8');
 assert.match(html,/src="studio\.mjs\?v=gif-20261202-r2"/);
 assert.match(script,/new URLSearchParams\(location.search\)\.get\('search'\)/);
});
