// GIF89a export. Palette index zero is transparent; disposal clears each frame.
const text=value=>[...new TextEncoder().encode(value)];
const word=n=>[n&255,n>>8];
const rgb=n=>[(n>>10)*8+4,((n>>5)&31)*8+4,(n&31)*8+4];
export function makePalette(hist){
 function box(ids){const lo=[255,255,255],hi=[0,0,0];let count=0;for(const id of ids){const v=rgb(id);count+=hist[id];for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],v[k]);hi[k]=Math.max(hi[k],v[k]);}}const ranges=hi.map((v,k)=>v-lo[k]);return {ids,count,axis:ranges.indexOf(Math.max(...ranges)),score:Math.max(...ranges)*Math.sqrt(count)};}
 const ids=Array.from(hist.keys()).filter(i=>hist[i]);if(!ids.length)return [[0,0,0],[0,0,0]];
 const boxes=[box(ids)];while(boxes.length<255){boxes.sort((a,b)=>b.score-a.score);const index=boxes.findIndex(b=>b.ids.length>1);if(index<0)break;const b=boxes.splice(index,1)[0];b.ids.sort((a,z)=>rgb(a)[b.axis]-rgb(z)[b.axis]);let sum=0,j=0;for(;j<b.ids.length-1;j++){sum+=hist[b.ids[j]];if(sum>=b.count/2)break;}const split=Math.min(j+1,b.ids.length-1);boxes.push(box(b.ids.slice(0,split)),box(b.ids.slice(split)));}
 return [[0,0,0],...boxes.map(b=>{const sum=[0,0,0];for(const id of b.ids){const v=rgb(id);for(let k=0;k<3;k++)sum[k]+=v[k]*hist[id];}return sum.map(v=>Math.round(v/b.count));})];
}
export function indexFrame(rgba,palette,cache=new Map()){
 const pixels=new Uint8Array(rgba.length/4);for(let i=0,j=0;i<rgba.length;i+=4,j++){
  if(rgba[i+3]<128)continue;
  const id=(rgba[i]>>3)*1024+(rgba[i+1]>>3)*32+(rgba[i+2]>>3);
  if(!cache.has(id)){const v=rgb(id);let best=Infinity,index=1;for(let k=1;k<palette.length;k++){const p=palette[k],distance=(v[0]-p[0])**2+(v[1]-p[1])**2+(v[2]-p[2])**2;if(distance<best){best=distance;index=k;}}cache.set(id,index);}pixels[j]=cache.get(id);
 }return pixels;
}
function lzw(pixels){let dict=new Map(),next=258,bits=9,acc=0,count=0,out=[];function emit(code){acc|=code<<count;count+=bits;while(count>=8){out.push(acc&255);acc>>>=8;count-=8;}if(next>=(1<<bits)&&bits<12)bits++;}emit(256);let prefix=pixels[0];for(let i=1;i<pixels.length;i++){let k=pixels[i],key=prefix*256+k,found=dict.get(key);if(found!==undefined){prefix=found;continue;}emit(prefix);if(next<4096)dict.set(key,next++);else{emit(256);dict=new Map();next=258;bits=9;}prefix=k;}emit(prefix);emit(257);if(count)out.push(acc&255);return out;}
export function createGIF(width,height,palette,fps=12){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>65535||height>65535||!Number.isFinite(fps)||fps<1||fps>100||palette.length<2||palette.length>256)throw Error('Invalid GIF settings.');
 const table=palette.map(c=>[...c]);while(table.length<256)table.push([0,0,0]);
 const chunks=[],push=a=>chunks.push(new Uint8Array(a));let count=0,finished=false;
 push([...text('GIF89a'),...word(width),...word(height),247,0,0,...table.flat()]);
 push([33,255,11,...text('NETSCAPE2.0'),3,1,0,0,0]);
 return {addFrame(pixels){if(finished||pixels.length!==width*height)throw Error('Invalid GIF frame.');const delay=Math.round((count+1)*100/fps)-Math.round(count*100/fps);count++;
  push([33,249,4,9,...word(delay),0,0,44,0,0,0,0,...word(width),...word(height),0,8]);
  const data=lzw(pixels);for(let i=0;i<data.length;i+=255){const block=data.slice(i,i+255);push([block.length,...block]);}push([0]);
 },finish(){if(finished||!count)throw Error('GIF needs frames.');finished=true;push([59]);return new Blob(chunks,{type:'image/gif'});}};
}
export async function exportGIF(render,progress,{count=48,fps=12}={}){
 if(!Number.isInteger(count)||count<1||count>600)throw Error('Invalid GIF frame count.');
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=640;
 const ctx=canvas.getContext('2d',{willReadFrequently:true}),hist=new Uint32Array(32768),pause=()=>new Promise(resolve=>setTimeout(resolve,0));
 for(let frame=0;frame<count;frame+=Math.max(1,Math.floor(count/12))){ctx.clearRect(0,0,512,640);render(ctx,frame/fps);const rgba=ctx.getImageData(0,0,512,640).data;for(let i=0;i<rgba.length;i+=16)if(rgba[i+3]>=128)hist[(rgba[i]>>3)*1024+(rgba[i+1]>>3)*32+(rgba[i+2]>>3)]++;await pause();}
 const palette=makePalette(hist),encoder=createGIF(512,640,palette,fps),cache=new Map();
 for(let frame=0;frame<count;frame++){ctx.clearRect(0,0,512,640);render(ctx,frame/fps);encoder.addFrame(indexFrame(ctx.getImageData(0,0,512,640).data,palette,cache));progress?.(frame+1,count);await pause();}
 return encoder.finish();
}
