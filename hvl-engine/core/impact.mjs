// Optional arcade rules. Track edges in simulation frames, never wall time.
export function movementOptions(a,input,tick,emit,side){
    const back=a.facing>0?input.left:input.right;
    if(back&&!a.heldBack&&!a.stun&&!a.spec.moves[a.state])a.guardTick=tick;
    a.heldBack=!!back;
    if(!a.y){a.airBurst=false;a.bounced=false;return;}
    if(a.throwMotion||a.hardLanding||a.customState)return;
    const pressed=key=>input.press?.includes(key);
    if(a.stun>0){
        if(a.stun<=5&&a.state==='hit'&&pressed('jump')&&a.life>0){
            a.stun=0;a.state='jump';a.age=0;a.vy=-4;delete a.reaction;
            a.vx=(input.left?-1:input.right?1:-a.facing)*6;
            emit('tech',a.x,a.y-70,side);
        }
        return;
    }
    if(a.airBurst||a.mobilityAction)return;
    const own=a.spec.moves[a.state];
    if(pressed('dash')&&(!own||a.attackOutcome==='hit'&&a.meter>=15)){
        if(own){a.meter-=15;delete a.attackOutcome;delete a.hitWindow;}
        a.airBurst=true;a.state='jump';a.age=0;a.vy=-2;
        a.vx=(input.left?-1:input.right?1:a.facing)*(a.spec.speed+10);
        a.pending.length=0;
        emit('burst',a.x,a.y-65,side);
        return {...input,press:input.press.filter(p=>p!=='dash')};
    }
}

export function impact(a,b,m,guard,tick,emit,target,finish){
    if(guard){
        if(tick-b.guardTick<=2&&!b.pushblockUsed){
            b.guardTick=-100;b.stun=Math.min(2,b.stun);
            b.meter=Math.min(b.spec.meter,b.meter+8);
            emit('perfect',b.x,b.y-96,target);
        }
        return;
    }
    if(!finish||m.throwArc||m.level==='throw'||b.life<=0)return;
    const heavy=b.spec.id==='lion-blade'||b.spec.id==='pulseforge-reactor';
    if(heavy)b.vx*=.87;
    if(b.bounced||!m.knockdown||m.projectile||m.damage<75)return;
    if(b.y<0&&m.fallFinish)b.bounce='floor';
    else if(a.state===a.spec.signature||m.technique){
        b.bounce='wall';b.vx=a.facing*(heavy?8:11);
    }
}

export function rebound(a,stage,emit,index){
    if(!a.bounce||a.bounced)return;
    if(!a.stun||a.throwMotion||a.life<=0){delete a.bounce;return;}
    const wall=a.bounce==='wall';
    if(wall?!(a.x<=a.spec.push&&a.vx<0||a.x>=stage.width-a.spec.push&&a.vx>0):a.y<0||a.vy<0)return;
    a.bounced=true;delete a.bounce;delete a.hardLanding;
    a.y=Math.min(-1,a.y);a.vy=wall?-7:-9;
    a.vx=wall?-Math.sign(a.vx)*6:a.vx*.5;
    a.state='hit';a.age=0;a.stun=15;
    emit(wall?'wall':'bounce',a.x,a.y-(wall?74:0),index);
}
