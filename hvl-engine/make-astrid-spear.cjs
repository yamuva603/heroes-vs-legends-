const fs=require('node:fs'),zlib=require('node:zlib');
const W=144,H=64,p=Buffer.alloc(W*H*4);
const set=(x,y,c)=>{if(x>=0&&x<W&&y>=0&&y<H){const i=(y*W+x)*4;p[i]=c[0];p[i+1]=c[1];p[i+2]=c[2];p[i+3]=c[3]??255;}};
const line=(x0,y0,x1,y1,w,c)=>{const dx=x1-x0,dy=y1-y0,n=Math.max(Math.abs(dx),Math.abs(dy));for(let i=0;i<=n;i++){const x=Math.round(x0+dx*i/n),y=Math.round(y0+dy*i/n);for(let ox=-w;ox<=w;ox++)for(let oy=-w;oy<=w;oy++)set(x+ox,y+oy,c);}};
const poly=(pts,c)=>{const minX=Math.max(0,Math.floor(Math.min(...pts.map(a=>a[0])))),maxX=Math.min(W-1,Math.ceil(Math.max(...pts.map(a=>a[0])))),minY=Math.max(0,Math.floor(Math.min(...pts.map(a=>a[1])))),maxY=Math.min(H-1,Math.ceil(Math.max(...pts.map(a=>a[1]))));for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){let inside=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const [ax,ay]=pts[i],[bx,by]=pts[j];if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;}if(inside)set(x,y,c);}};
line(7,32,116,32,5,[20,32,54,255]);
line(9,32,116,32,2,[205,156,64,255]);
line(9,30,116,30,1,[246,220,133,255]);
poly([[110,32],[137,18],[126,32],[137,46]], [28,70,112,255]);
poly([[114,32],[140,21],[130,32],[140,43]], [231,246,255,255]);
line(110,32,137,21,1,[127,205,242,255]);
line(110,32,137,43,1,[116,178,224,255]);
for(let i=0;i<12;i++){const x=20+i*7;line(x,23-(i%2),x+4,19-(i%2),1,[143,225,255,120]);line(x,41+(i%2),x+4,45+(i%2),1,[90,178,239,90]);}
function crc(bytes){let v=0xffffffff;for(const byte of bytes){v^=byte;for(let i=0;i<8;i++)v=v>>>1^((v&1)?0xedb88320:0);}return(v^0xffffffff)>>>0;}
function chunk(t,d){const tt=Buffer.from(t),n=Buffer.alloc(4),c=Buffer.alloc(4);n.writeUInt32BE(d.length);c.writeUInt32BE(crc(Buffer.concat([tt,d])));return Buffer.concat([n,tt,d,c]);}
const ih=Buffer.alloc(13);ih.writeUInt32BE(W);ih.writeUInt32BE(H,4);ih[8]=8;ih[9]=6;const rows=Buffer.alloc(H*(1+W*4));for(let y=0;y<H;y++){rows[y*(1+W*4)]=0;p.copy(rows,y*(1+W*4)+1,y*W*4,(y+1)*W*4);}const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('IDAT',zlib.deflateSync(rows,{level:9})),chunk('IEND',Buffer.alloc(0))]);fs.writeFileSync('work/hvl-guy-polish/assets/astrid/spear-projectile.png',png);console.log('Wrote Astrid spear projectile.');
