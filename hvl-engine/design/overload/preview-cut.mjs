import {cuts} from './two-hand.mjs';
import {W,H,png,chunk} from './pixels.mjs';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
const out=process.argv[2];
const width=298,height=270;
function sheet(frames,cols,scale=1){
    const stride=cols*width*scale,rows=Math.ceil(frames.length/cols);
    const data=Buffer.alloc(stride*height*rows*scale*4);
    frames.forEach(({buf},i)=>{
        let count=0;
        for(let y=0;y<height;y++)for(let x=0;x<width;x++){
            const off=4*((y+23)*W+110+x);
            const bg=y===257?0x887d92ff:y>257?0x242230ff:0x39374bff;
            const color=buf[off+3]?buf.readUInt32BE(off):bg;
            if(buf[off+3])count++;
            const start=(Math.floor(i/cols)*height+y)*scale*stride+(i%cols*width+x)*scale;
            for(let dy=0;dy<scale;dy++)for(let dx=0;dx<scale;dx++)data.writeUInt32BE(color,4*(start+dy*stride+dx));
        }
        for(let n=0;n<W*H;n++)if(buf[n*4+3])count--;
        if(count)throw Error('Cropped pixels at '+i);
    });
    return png(data,stride,rows*height*scale);
}
writeFileSync(join(out,'Overload-cut-frames.png'),sheet(cuts,5));
writeFileSync(join(out,'Overload-cut-poses.png'),sheet([cuts[0],cuts[6],cuts[9],cuts[15]],2,2));
const images=cuts.map(f=>sheet([f],1,2));
const word=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b;};
const parts=[images[0].subarray(0,33),chunk('acTL',word(images.length),word(0))];
let seq=0;
for(const [i,img] of images.entries()){
    const data=img.subarray(41,41+img.readUInt32BE(33));
    const ticks=i===0?9:i===22?11:1;
    parts.push(chunk('fcTL',word(seq++),img.subarray(16,24),word(0),word(0),Buffer.from([0,ticks,0,24,0,0])));
    parts.push(i===0?chunk('IDAT',data):chunk('fdAT',word(seq++),data));
}
writeFileSync(join(out,'Overload-cut.png'),Buffer.concat([...parts,chunk('IEND')]));
const page=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Overload • Two-handed cut</title>
<style>
body{max-width:650px;margin:5vh auto;padding:0 18px;font:16px system-ui;color:#faf5ff;background:#15131d}
h1{margin:.25em 0 .7em;font-size:28px}small{letter-spacing:.13em;color:#ff8a97}img{width:100%;image-rendering:pixelated;display:block;border-radius:10px}
button,select{background:#413950;border:1px solid #716680;border-radius:6px;padding:.6em;font:inherit;color:white}button{cursor:pointer}input{flex:1;accent-color:#ff5366}nav{display:flex;gap:10px;align-items:center;margin:14px 0;flex-wrap:wrap}
</style><small>OVERLOAD　 /　 SWORD STUDY</small><h1>Two-handed cut</h1><img id="sprite" alt="Overload raising his sword and cutting forward">
<nav><button id="play">Pause</button><select id="rate" aria-label="Speed"><option value="60">Game speed</option><option value="30" selected>Half speed</option><option value="15">Quarter speed</option></select>
<button id="mirror">Mirror</button><button id="guard">Guard</button><button id="strike">Contact</button></nav>
<nav><input id="pos" aria-label="Drawing" type="range" min="0" max="22" value="0"><output id="desc"></output></nav>
<script>
const frames=${JSON.stringify(images.map(b=>'data:image/png;base64,'+b.toString('base64')))}.map(src=>{const i=new Image();i.src=src;return i});
const el=id=>document.getElementById(id);let last=0,t=-10,active=true,prev=-1;
function playing(on){active=on;el('play').textContent=on?'Pause':'Play'}
function seek(i){playing(false);t=i}
el('pos').oninput=()=>seek(+el('pos').value);el('guard').onclick=()=>seek(0);el('strike').onclick=()=>seek(9);
el('mirror').onclick=()=>{const s=el('sprite').style;s.transform=s.transform?'':'scaleX(-1)'};
el('play').onclick=()=>playing(!active);
function animate(now){
    if(active){t+=Math.min(85,now-last)*Number(el('rate').value)/1000;if(t>=33)t=-10}
    last=now;
    const i=Math.max(0,Math.min(22,Math.floor(t)));
    if(i!==prev){
        el('sprite').src=frames[i].src;el('pos').value=i;
        el('desc').textContent=(i===0||i===22?'Guard':i<9?'Wind-up':i<13?'Contact':'Recovery')+' · '+(i+1)+' / 23';prev=i;
    }
    requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
</script>`;
writeFileSync(join(out,'Overload-cut.html'),page);
for(const key of ['main','off']){
    for(let i=0;i<2;i++){
        console.log(key,i,cuts.map(f=>Math.round(Math.hypot(...f[key][i].map((x,n)=>x-f[key][i+1][n])))).join(' '));
    }
}
