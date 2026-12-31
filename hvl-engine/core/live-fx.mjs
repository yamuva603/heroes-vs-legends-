// Only the game renderer uses these presentation rules. Other effects keep
// their public API for Studio, imported fighters and standalone previews.
import {createFx as createEffects} from './fx.mjs';
import {drawTrail} from './strike-trails.mjs';
import {impactView} from './impact-poses.mjs';
export * from './fx.mjs';

export function createFx(){
    const fx=createEffects();
    const hits=new WeakMap();
    return {...fx,
    swing(c,a,x,y,zoom){return drawTrail(c,a,x,y,zoom)||fx.swing(c,a,x,y,zoom)},
    update(state,events){
        const result=fx.update(state,events);
        for(const e of events){
            const a=state.fighters[e.target];
            if(!a?.spec.steadyGuard)continue;
            if(e.kind==='ground-impact'||e.kind==='block')hits.delete(a);
            if(e.kind==='hit'){
                const hit=fx.struck()[e.target];
                hits.set(a,{...hit,sweep:a.state==='knockdown'&&a.y>=0&&!a.throwMotion});
            }
        }
        return result;
    },
    shake(side,state,flashing,zoom){
        // Registered poses already get a strength-specific kick. Do not
        // alternate a second, wall-clock displacement during hit-stop.
        if(state.fighters[side]?.spec.steadyGuard)return 0;
        return fx.shake(side,state,flashing,zoom);
    },
    squash(a,view){
        if(!a.spec.reactionCels)return fx.squash(a,view);
        if(a.state==='idle'&&a.y>=0&&!a.reaction){
            // Review guards already have registered breathing and cloth cels.
            if(a.spec.steadyGuard)return view;
            const guard=a.spec.animations.idle.frames[0];
            if(!guard.image.startsWith('assets/')||a.spec.visualModel)return view;
            // Hold a single silhouette through the idle cycle.
            return {...view,sample:{frame:guard,index:0}};
        }
        if(a.spec.steadyGuard){
            if(a.state==='land'||a.state==='jump')return view;
            if(a.reaction||a.state==='hit'||a.state==='knockdown'||a.state==='rise')
                return impactView(a,view,hits.get(a));
        }
        if(a.reaction||a.state==='hit'||a.state==='knockdown'||a.state==='rise')return view;
        return fx.squash(a,view);
    }};
}
