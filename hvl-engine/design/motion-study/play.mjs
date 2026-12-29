const $=s=>document.querySelector(s),views=[...document.querySelectorAll('canvas')].map(c=>c.getContext('2d'));
let mode='walk',indexFrame=0,run=true,last=0;
const ready=Promise.all(Object.entries(images).map(async([k,src])=>{const im=new Image();images[k]=im;im.src=src;await im.decode()}));
function paint(){
    const frames=data[mode],f=frames[indexFrame],q=pose(mode,frames,indexFrame);
    const floor=mode==='jump'?224:212,zoom=mode==='jump'?.71:1.08;
    for(const [i,c] of views.entries()){
        const g=c.createLinearGradient(0,0,0,240);g.addColorStop(0,'#1a192d');g.addColorStop(1,'#504064');c.fillStyle=g;c.fillRect(0,0,338,240);
        c.fillStyle='#19182a';c.fillRect(0,floor,338,30);
        c.save();c.translate(169,floor);c.scale(zoom,zoom);
        for(let n=-12;n<23;n++){
            const x=n*32-f.x;c.fillStyle='#ffffff12';c.fillRect(x,-320,1,320);
            c.fillStyle='#9084ae';c.fillRect(x,0,1,n%4?5:11);
        }
        c.fillStyle='#aaa1c9';c.fillRect(-260,0,520,1);
        c.fillStyle='#08051470';c.beginPath();c.ellipse(0,2,56+f.y*.18,5,0,0,7);c.fill();
        c.translate(0,f.y);
        if(i){
            if(mode==='lp'&&f.state==='lp'&&f.age>=4&&f.age<7){
                c.fillStyle='#ffac472e';c.fillRect(20,-128,58,26);c.strokeStyle='#ffb76d';c.strokeRect(20,-128,58,26);
            }
            draw(c,q,indexFrame,$('#rig').checked);
            if($('#rig').checked)q.feet.forEach(([x],j)=>{if(q.locked[j]){c.fillStyle='#6affed';c.fillRect(x-8,0,21,2)}});
        }else{
            const [u,v,w,h]=f.crop,[x,y]=f.offset;
            c.drawImage(images[f.image],u,v,w,h,(x-f.anchor[0])*f.scaleX,(y-f.anchor[1])*f.scaleY,w*f.scaleX,h*f.scaleY);
        }
        c.restore();
    }
    $('#scrub').value=indexFrame;
    $('output').textContent=(indexFrame+1)+' / '+frames.length;
    $('#phase').textContent=mode==='lp'&&f.state==='lp'?(f.age<4?'WIND-UP':f.age<7?'ACTIVE':'RECOVERY'):f.state.toUpperCase()+'  ·  '+Math.round(f.x)+' PX TRAVEL  ·  '+Math.round(-f.y)+' PX HEIGHT';
}
function select(modeName){
    mode=modeName;indexFrame=0;last=0;
    for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',b.dataset.mode===mode);
    const frames=data[mode];$('#scrub').max=frames.length-1;
    $('#hint').textContent={walk:'Watch the mint line under each planted foot. It follows a floor mark while the other leg steps. The shoulders turn against the hips and the sash settles after the stop.',lp:'The palm loads back, then reaches the orange hit area for three ticks. Watch the sword hand and sash follow the body back to guard.',jump:'Both sides use the same jump arc. The knees rise separately, hold near the apex and extend before the body absorbs the landing.'}[mode];
    const a=$('#save');if(a.href)URL.revokeObjectURL(a.href);
    a.href=URL.createObjectURL(new Blob([JSON.stringify(frames.map((f,t)=>({tick:t,root:[f.x,f.y],...pose(mode,frames,t)})))],{type:'application/json'}));
    a.download='B-'+mode+'.json';paint();
}
function play(value){run=value;last=0;$('#play').textContent=run?'Pause':'Play'}
function seek(n){play(false);indexFrame=(n+data[mode].length)%data[mode].length;paint()}
function loop(now){
    if(run){
        if(!last)last=now;
        const step=1000/(60*Number($('#speed').value)),delta=Math.floor((now-last)/step);
        if(delta>0){last+=delta*step;indexFrame=(indexFrame+delta)%data[mode].length;paint()}
    }
    requestAnimationFrame(loop);
}
ready.then(()=>{
    document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{select(b.dataset.mode);play(true)});
    $('#scrub').oninput=e=>seek(Number(e.target.value));$('#next').onclick=()=>seek(indexFrame+1);$('#prev').onclick=()=>seek(indexFrame-1);
    $('#rig').onchange=paint;$('#play').onclick=()=>play(!run);select('walk');requestAnimationFrame(loop);
});
