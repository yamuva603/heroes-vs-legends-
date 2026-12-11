export function drawTrainingRig(ctx,actor,x,y,zoom){
    const {state,age,spec}=actor;
    const move=spec.moves[state],tick=Math.max(0,age-1);
    const active=move&&tick>=move.startup&&tick<move.startup+move.active;
    const low=state==='crouch'||state.startsWith('crouch-')||state==='block-low';
    const down=state==='knockdown';
    const guard=state==='block'||state==='block-low';
    const lean=state==='hit'?-12:state==='dash'?8:move&&tick<move.startup?-5:0;
    const hip=down?-14:low?-33:-47,shoulder=hip-30;
    const stride=['walk','back-walk','dash'].includes(state)?Math.sin(age*.55)*13:0;
    const kick=state.endsWith('lk')||state.endsWith('hk');
    const reaches=move?.box&&tick>=move.startup;
    const extension=reaches?(active?1:.54):0;
    const endX=move?.box?move.box.x+move.box.w-8:16;
    const endY=move?.box?move.box.y+move.box.h/2:shoulder;
    const arm=[20+(endX-20)*extension,shoulder+(endY-shoulder)*extension];
    const foot=[15+(endX-15)*extension,hip+(endY-hip)*extension];
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(actor.facing*zoom,zoom);
    if(down)ctx.rotate(-.8);
    function limb(points,color,width){
        for(const [paint,strokeWidth] of [['#101827',width+5],[color,width]]){
            ctx.strokeStyle=paint;ctx.lineWidth=strokeWidth;ctx.lineCap='round';ctx.lineJoin='round';
            ctx.beginPath();ctx.moveTo(...points[0]);for(const point of points.slice(1))ctx.lineTo(...point);ctx.stroke();
        }
    }
    const palette=spec.color,trim=spec.trainingRig==='round'?'#baf4ff':'#ffe0ad';
    limb([[-5,hip],[-10-stride*.45,hip*.48],[-13-stride,0]],palette,11);
    limb([[4,hip],[13+stride*.5,hip*.57],kick&&reaches?foot:[14+stride,0]],trim,12);
    const rearHand=guard?[14,shoulder-4]:state==='special'&&reaches?[arm[0]-9,arm[1]+8]:[-16+lean,shoulder+9];
    limb([[-6+lean,shoulder],[-19+lean,shoulder+13],rearHand],palette,9);
    limb([[lean,shoulder],[0,hip]],palette,24);
    ctx.fillStyle=trim;ctx.fillRect(-10,hip-13,19,5);
    limb([[lean+5,shoulder],[12+lean,shoulder+8],guard?[18,shoulder-14]:
        kick?[17,shoulder+4]:!reaches&&move?[9,shoulder-4]:arm],trim,10);
    ctx.fillStyle='#101827';ctx.strokeStyle='#101827';ctx.lineWidth=5;
    ctx.beginPath();
    if(spec.trainingRig==='round')ctx.ellipse(lean+2,shoulder-13,13,14,0,0,Math.PI*2);
    else ctx.rect(lean-12,shoulder-25,27,24);
    ctx.stroke();ctx.fillStyle=palette;ctx.fill();
    ctx.fillStyle='#101827';ctx.fillRect(lean+2,shoulder-19,11,5);
    if(active&&move.box){
        const box=move.box;
        ctx.fillStyle=palette;ctx.globalAlpha=.20;
        ctx.fillRect(box.x,box.y,box.w,box.h);
        ctx.globalAlpha=.78;ctx.strokeStyle=trim;ctx.lineWidth=1;
        ctx.strokeRect(box.x+.5,box.y+.5,box.w-1,box.h-1);
    }
    ctx.restore();
}
