const fs=require('node:fs'),zlib=require('node:zlib');
const out='work/hvl-guy-polish/assets/astrid'; fs.mkdirSync(out,{recursive:true});
const sheets=[
  ['C:/Users/isacc/AppData/Local/Temp/codex-clipboard-9c8993da-3729-4c6f-b98c-905d3999d9c4.png',['air-heavy','air-jab','air-knee','air-kick','ready','recoil','down','rise','guard','grab','thrust','wide']],
  ['C:/Users/isacc/AppData/Local/Temp/codex-clipboard-d97213b0-3f5a-45b9-a7d5-86ec823de2a1.png',['ready-alt','walk','crouch','jump','guard-low','thrust-low','uppercut','sweep','low-jab','uppercut-air','knee','down-low']]
];
function readPng(file){const b=fs.readFileSync(file);let pos=8,w,h,parts=[];while(pos<b.length){const n=b.readUInt32BE(pos),type=b.toString('ascii',pos+4,pos+8),d=b.subarray(pos+8,pos+8+n);pos+=12+n;if(type==='IHDR'){w=d.readUInt32BE(0);h=d.readUInt32BE(4);}if(type==='IDAT')parts.push(d);if(type==='IEND')break;}const raw=zlib.inflateSync(Buffer.concat(parts)),row=w*4,out=Buffer.alloc(w*h*4);let at=0;for(let y=0;y<h;y++){const f=raw[at++],cur=raw.subarray(at,at+row);at+=row;const prev=y?out.subarray((y-1)*row,y*row):null;for(let x=0;x<row;x++){const a=x>=4?cur[x-4]:0,bb=prev?prev[x]:0,c=prev&&x>=4?prev[x-4]:0;let v=cur[x];if(f===1)v=(v+a)&255;else if(f===2)v=(v+bb)&255;else if(f===3)v=(v+Math.floor((a+bb)/2))&255;else if(f===4){const p=a+bb-c,pa=Math.abs(p-a),pb=Math.abs(p-bb),pc=Math.abs(p-c);v=(v+(pa<=pb&&pa<=pc?a:pb<=pc?bb:c))&255;}out[y*row+x]=v;}}return {w,h,p:out};}
function crc(bytes){let v=0xffffffff;for(const byte of bytes){v^=byte;for(let i=0;i<8;i++)v=v>>>1^((v&1)?0xedb88320:0);}return(v^0xffffffff)>>>0;}
function chunk(type,data){const t=Buffer.from(type),n=Buffer.alloc(4),c=Buffer.alloc(4);n.writeUInt32BE(data.length);c.writeUInt32BE(crc(Buffer.concat([t,data])));return Buffer.concat([n,t,data,c]);}
function writePng(w,h,p){const header=Buffer.alloc(13);header.writeUInt32BE(w);header.writeUInt32BE(h,4);header[8]=8;header[9]=6;const rows=Buffer.alloc(h*(1+w*4));for(let y=0;y<h;y++){rows[y*(1+w*4)]=0;p.copy(rows,y*(1+w*4)+1,y*w*4,(y+1)*w*4);}return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',zlib.deflateSync(rows,{level:9})),chunk('IEND',Buffer.alloc(0))]);}
function clean(src){
  const {w,h,p}=src, opaque=new Uint8Array(w*h),seen=new Uint8Array(w*h),queue=[];
  const nearBlack=(i)=>p[i*4]<48&&p[i*4+1]<48&&p[i*4+2]<55&&p[i*4+3]>0;
  for(let x=0;x<w;x++){if(nearBlack(x)){seen[x]=1;queue.push(x);}const i=(h-1)*w+x;if(nearBlack(i)){seen[i]=1;queue.push(i);}}
  for(let y=0;y<h;y++)for(const x of [0,w-1]){const i=y*w+x;if(nearBlack(i)&&!seen[i]){seen[i]=1;queue.push(i);}}
  for(let q=0;q<queue.length;q++){const i=queue[q],x=i%w,y=(i/w)|0;for(const n of [i-1,i+1,i-w,i+w])if(n>=0&&n<w*h&&!seen[n]&&Math.abs((n%w)-x)+(Math.abs((n/w|0)-y))===1&&nearBlack(n)){seen[n]=1;queue.push(n);}}
  for(let i=0;i<w*h;i++){const o=i*4,r=p[o],g=p[o+1],b=p[o+2],a=p[o+3];if(a===0||seen[i]||(r>220&&g<105&&b<105)||(r>220&&g>165&&b<110)){p[o+3]=0;continue;}opaque[i]=1;}
  return src;
}
function crop(src,cellX,cellY){const {w,h,p}=src,cw=Math.floor(w/4),ch=Math.floor(h/3),x0=cellX*cw,y0=cellY*ch;let minX=cw,minY=ch,maxX=0,maxY=0;for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){const a=p[((y0+y)*w+x0+x)*4+3];if(a){minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x+1);maxY=Math.max(maxY,y+1);}}const scale=Math.min(272/(maxX-minX),226/(maxY-minY)),W=288,H=256,out=Buffer.alloc(W*H*4);for(let y=minY;y<maxY;y++)for(let x=minX;x<maxX;x++){const sx=Math.floor((x-minX)*scale),sy=Math.floor((y-minY)*scale),dx=Math.floor(144-(maxX-minX)*scale/2+sx),dy=236-Math.floor((maxY-minY)*scale)+sy;if(dx>=0&&dx<W&&dy>=0&&dy<H){const si=((y0+y)*w+x0+x)*4,di=(dy*W+dx)*4;out[di]=p[si];out[di+1]=p[si+1];out[di+2]=p[si+2];out[di+3]=p[si+3];}}return writePng(W,H,out);}
for(const [file,names] of sheets){const src=clean(readPng(file));for(let i=0;i<names.length;i++)fs.writeFileSync(`${out}/${names[i]}.png`,crop(src,i%4,Math.floor(i/4)));}
console.log('Cut and cleaned '+sheets.reduce((n,s)=>n+s[1].length,0)+' Astrid source frames.');
