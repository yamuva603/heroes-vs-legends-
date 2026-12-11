import {onGround} from './movement.mjs';

// This opponent sees simulation state and sends the same inputs as a player.
export function smartSparInput(dummy,opponent,state){
    const distance=Math.abs(dummy.x-opponent.x);
    const toward=opponent.x>=dummy.x?{right:true}:{left:true};
    const away=toward.right?{left:true}:{right:true};
    const pulse=dummy.spec.id==='pulseforge-reactor';
    const own=dummy.spec.moves[dummy.state],threat=opponent.spec.moves[opponent.state];
    const press=(button,held={})=>({...held,press:[button]});
    if(dummy.throwMotion)return dummy.throwMotion.age<2?press('throw'):{};
    if(dummy.state==='knockdown'&&dummy.age===2)return press('throw',away);
    if(dummy.stun||state.freeze)return away;
    if(own){
        if(dummy.attackOutcome!=='hit'||dummy.pending.length)return {};
        if(own.followJump)return press('jump',{up:true});
        if(onGround(dummy)){
            if(pulse&&['lp','crouch-lp'].includes(dummy.state)&&distance<110)return press('hp',{down:true});
            if(own.cancelRules?.some(rule=>rule.to==='special')&&onGround(opponent))return press('special');
        }else if(dummy.state==='air-lp')return press(pulse?'hp':'lk');
        else if(['air-lp','air-lk','air-hp'].includes(dummy.state))return press('hk');
        return {};
    }
    if(!onGround(dummy)){
        if(!onGround(opponent)&&distance<115&&Math.abs(dummy.y-opponent.y)<58)return press('lp',toward);
        if(pulse&&distance<90&&dummy.y<-32&&dummy.vy>2)return press('hk',{...toward,down:true});
        return toward;
    }
    // React once the pose has been visible for several ticks.
    if(threat&&opponent.age>=4&&distance<120&&opponent.age<threat.startup+threat.active){
        const overhead=['high','overhead'].includes(threat.level);
        return {...away,down:!overhead};
    }
    if(distance>230&&pulse&&!state.projectiles.some(p=>p.owner===1)&&state.tick%120<20)return press('special');
    if(distance>140)return dummy.mobilityAction?toward:press('dash',toward);
    if(!onGround(opponent)&&distance<80&&opponent.y<-12)return press('hp',{down:true});
    if(!onGround(opponent)||distance>100)return toward;
    if(opponent.stun>0&&['knockdown','rise','block','block-low'].includes(opponent.state))return {};
    const phase=state.tick%89;
    if(distance<69&&phase<15)return press('throw');
    if(phase<41)return press('lk',{down:true});
    return press('lp');
}

