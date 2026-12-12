// Removes the last composite-sheet artifacts from already-cut Astrid PNGs.
// Kept as a standalone, repeatable pass so asset cleanup does not require
// re-downloading or re-cutting the supplied source sheets.
const fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path');
const root='work/hvl-guy-polish/assets/astrid';
function readPng(file){const b=fs.readFileSync(file);let pos=8,w,h,parts=[];while(pos<b.length){const n=b.readUInt32BE(pos),type=b.toString('ascii',pos+4,pos+8),d=b.subarray(pos+8,pos+8+n);pos+=12+n;if(type==='IHDR'){w=d.readUInt32BE(0);h=d.readUInt32BE(4);}if(type==='IDAT')parts.push(d);if(type==='IEND')break;}const raw=zlib.inflateSync(Buffer.concat(parts)),row=w*4,out=Buffer.alloc(w*h*4);let at=0;for(let y=0;y<h;y++){const f=raw[at++],cur=raw.subarray(at,at+row);at+=row;const prev=y?out.subarray((y-1)*row,y*row):null;for(let x=0;x<row;x++){const a=x>=4?cur[x-4]:0,bb=prev?prev[x]:0,c=prev&&x>=4?prev[x-4]:0;let v=cur[x];if(f===1)v=(v+a)&255;else if(f===2)v=(v+bb)&255;else if(f===3)v=(v+Math.floor((a+bb)/2))&255;else if(f===4){const q=a+bb-c,pa=Math.abs(q-a),pb=Math.abs(q-bb),pc=Math.abs(q-c);v=(v+(pa<=pb&&pa<=pc?a:pb<=pc?bb:c))&255;}out[y*row+x]=v;}}return {w,h,p:out};}
function crc(bytes){let v=0xffffffff;for(const byte of bytes){v^=byte;for(let i=0;i<8;i++)v=v>>>1^((v&1)?0xedb88320:0);}return(v^0xffffffff)>>>0;}
function chunk(type,data){const t=Buffer.from(type),n=Buffer.alloc(4),c=Buffer.alloc(4);n.writeUInt32BE(data.length);c.writeUInt32BE(crc(Buffer.concat([t,data])));return Buffer.concat([n,t,data,c]);}
function writePng(w,h,p){const ih=Buffer.alloc(13);ih.writeUInt32BE(w);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=6;const rows=Buffer.alloc(h*(1+w*4));for(let y=0;y<h;y++){rows[y*(1+w*4)]=0;p.copy(rows,y*(1+w*4)+1,y*w*4,(y+1)*w*4);}return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('IDAT',zlib.deflateSync(rows,{level:9})),chunk('IEND',Buffer.alloc(0))]);}
function clean(file){const {w,h,p}=readPng(file);const halo=(r,g,b)=>r>145&&b>145&&g<125&&r+b>370;for(let i=0;i<w*h;i++){const o=i*4;if(halo(p[o],p[o+1],p[o+2]))p[o+3]=0;}
  const mask=new Uint8Array(w*h),seen=new Uint8Array(w*h),parts=[];for(let i=0;i<w*h;i++)if(p[i*4+3])mask[i]=1;
  for(let s=0;s<mask.length;s++){if(!mask[s]||seen[s])continue;const q=[s];seen[s]=1;for(let k=0;k<q.length;k++){const i=q[k],x=i%w,y=(i/w)|0;for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++){if(!ox&&!oy)continue;const nx=x+ox,ny=y+oy;if(nx<0||ny<0||nx>=w||ny>=h)continue;const n=ny*w+nx;if(mask[n]&&!seen[n]){seen[n]=1;q.push(n);}}}parts.push(q);}
  parts.sort((a,b)=>b.length-a.length);const keep=new Set(parts[0]??[]);for(let i=0;i<w*h;i++)if(!keep.has(i))p[i*4+3]=0;
  if(path.basename(file)==='down.png'){
    for(let y=211;y<h;y++)for(let x=0;x<w;x++)p[(y*w+x)*4+3]=0;
  }
  fs.writeFileSync(file,writePng(w,h,p));return parts.length;
}
for(const name of fs.readdirSync(root).filter(name=>name.endsWith('.png')&&!name.includes('clean-check')))console.log(name+' components='+clean(path.join(root,name)));
