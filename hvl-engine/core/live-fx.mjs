// Only the game renderer uses these presentation rules. Other effects keep
// their public API for Studio, imported fighters and standalone previews.
import {createFx as createEffects} from './fx.mjs';
export * from './fx.mjs';

export function createFx(){
    const fx=createEffects();
    return {...fx,squash(a,view){
        if(!a.spec.reactionCels)return fx.squash(a,view);
        if(a.state==='idle'&&a.y>=0&&!a.reaction){
            // Review guards already have registered breathing and cloth cels.
            if(a.spec.steadyGuard)return view;
            const guard=a.spec.animations.idle.frames[0];
            if(!guard.image.startsWith('assets/')||a.spec.visualModel)return view;
            // Hold a single silhouette through the idle cycle.
            return {...view,sample:{frame:guard,index:0}};
        }
        if(a.reaction||a.state==='hit'||a.state==='knockdown'||a.state==='rise')return view;
        return fx.squash(a,view);
    }};
}
