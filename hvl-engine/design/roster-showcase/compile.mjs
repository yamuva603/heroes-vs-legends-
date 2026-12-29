// Run in hvl-engine. This produces a review build without rewriting gameplay files.
import {readFileSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import {exposures,atlas} from '../pulseforge-showcase/exposures.mjs';
import {withPulseTuning} from '../../pulse-tuning.mjs';
import {createMatch} from '../../core/engine.mjs';
import {buildAlterSpec} from '../../core/alter-form.mjs';
import {FINISHERS} from '../../core/fighter-traits.mjs';
const read=p=>readFileSync(p,'utf8');
const project=withPulseTuning(JSON.parse(read('project.json')));
const shots={guy:['quarrel','quarrel'],'vera-strike':['orchid'],astrid:['spear','pinions'],
    'synth-dual-saber':['crescent','rotor'],'arcane-katana-mage':['sigil','seal'],overload:['cinder'],'lion-blade':['claymore','claymore']};
const effects={
    ward:'mist-reply smoke-veil lion-parry still-water heat-sink oath-wall alter-awakening petal-step',
    sweep:'iron-reap wire-cut lotus-trip horizon-sweep ribbon-slide heel-snare scorch',
    upper:'rising-slash crown-break servo-riser moon-rise halo-lift flare-rise ascension sky-split violet-crescent reed-vault',
    drop:'anvil-drop kings-fall overhead falling-slash starfall-dive seraph-pillar ash-vault fang-drop violet-dive dive-kick redline split-flare storm-fang',
    rush:'advancing-cut violet-rush shoulder-barge wingspear dawn-lance twin-thrust saber-throw palm-break ember-rush gatebreaker brand arcane-lance force-dash'
};
const root='design/incoming/';
export function compile({bodies=false}={}){
    const data={},art={};
    function add(image){if(!art[image])art[image]='data:image/png;base64,'+readFileSync(image).toString('base64')}
    for(const c of project.characters){
        const normal=createMatch(project,{ids:[c.id,'guy']}).state.fighters[0].spec;
        for(const spec of [normal,buildAlterSpec(normal)].filter(Boolean)){
            const id=spec.id,key=id+(spec.alterOf?'/alter':''),dir=root+key+'/',pf=id==='pulseforge-reactor';
            const meta=pf?JSON.parse(read(dir+'manifest.json')):JSON.parse(read(dir+'effects/atlas.json'));
            const pfClips=pf?exposures(spec,meta):null;
            const pack=data[key]={name:spec.name+(spec.alterOf?' • Alter':''),clips:{},shots:{},info:{},mounts:{},scale:spec.scale,wings:spec.wings};
            if(pack.wings)add(pack.wings.image);
            const fx=(name,i,x=0,y=0)=>{
                i=Math.max(0,Math.min(7,Math.floor(i)));
                if(pf)return atlas(meta,name,i,x,y);
                const [w,h,ax,ay]=meta[name];
                return {image:dir+'effects/'+name+'.png',anchor:[ax-x,ay-y],crop:[i%4*w,Math.floor(i/4)*h,w,h]};
            };
            pack.end=Array.from({length:8},(_,i)=>fx(pf?'collapse':'art-return',i));
            pack.end.forEach(f=>add(f.image));
            const superMove=FINISHERS[id];
            for(const [state,m] of Object.entries(spec.moves)){
                const {startup:s,active:a,recovery:r,projectile:p}=m;
                if(p){
                    const angle=Math.atan2(p.vy||0,p.speed)*180/Math.PI;
                    const name=pf?'flight':shots[id][state==='special'?0:1];
                    pack.shots[state]={loop:true,frames:Array.from({length:8},(_,i)=>({
                        ...fx(name,i),ticks:1,rotation:angle
                    }))};
                    add(pack.shots[state].frames[0].image);
                }
                for(const superOn of state===superMove.move?[false,true]:[false]){
                    const slot=state+(superOn?':super':''),name=superOn?superMove.name:m.name;
                    const file=superOn?name.toLowerCase().replaceAll(' ','-'):state;
                    const phases=['startup','contact','recovery'].map(phase=>{
                        const list=[];
                        for(let j=1;j<=4;j++){
                            const image=dir+file+'-'+phase+(j===1?'':'-'+j)+'.png';
                            if(existsSync(image))list.push(image);
                        }
                        return list;
                    });
                    const custom=phases.every(f=>f.length);
                    assert(custom,key+' missing drawing for '+slot);
                    const frames=[];
                    for(let tick=0;tick<s+a+r;tick++){
                        const phase=tick<s?0:tick<s+a?1:2,offset=tick-[0,s,s+a][phase],len=[s,a,r][phase];
                        let f;
                        if(pf)f=pfClips[file].frames[tick];
                        else{
                            const sequence=phases[phase],windows=m.windows;
                            let n=Math.floor(offset*sequence.length/len);
                            if(phase===1&&windows?.length===sequence.length)n=Math.max(0,windows.findLastIndex(([from])=>tick>=from));
                            if(custom){
                                f={image:sequence[n],anchor:spec.animations.idle.frames[0].anchor,ticks:1};
                                if(spec.wings){
                                    const low=/crouch|horizon|pillar/.test(state),fly=/air-|starfall|wing-shot/.test(state);
                                    const [ax,ay]=f.anchor;
                                    f.pose=file+'-'+phase+n;
                                    f.crop=[0,0,320,256];f.offset=[0,0];f.scaleX=f.scaleY=1;
                                    pack.mounts[f.pose]=[ax+(phase===1?5:-10),ay-(low?82:fly?99:132),fly?'soar':low?'low':'guard'];
                                }
                            }
                            const layer=(kind,index,x,y)=>(f.layers??=[]).push(fx('art-'+kind,index,Math.round(x/spec.scale),Math.round(y/spec.scale)));
                            if(p&&phase===0&&tick>=s-6)layer('coil',(tick-s+6)*1.4,p.offsetX*.72,p.offsetY);
                            if(p&&tick>=s&&tick<s+5)layer('return',tick-s+2,p.offsetX,p.offsetY);
                            if(superOn&&tick<s+a)layer('super',tick*8/(s+a),15,-86);
                            if(!p&&phase===1&&!state.endsWith('throw')&&!/(^|-)[lm][pk]$/.test(state)){
                                const kind=Object.keys(effects).find(k=>effects[k].split(' ').includes(state))??
                                    (state.startsWith('crouch-')?'sweep':state.endsWith('hp')?'rush':'drop');
                                const y={sweep:-32,upper:-106,drop:-84,ward:-83,rush:-108}[kind];
                                layer(kind,offset*8/len,kind==='rush'?79:kind==='ward'?42:38,y);
                            }
                        }
                        assert(f?.image,key+' '+slot);
                        add(f.image);f.layers?.forEach(l=>add(l.image));frames.push(f);
                    }
                    pack.clips[slot]={frames,loop:false};
                    pack.info[slot]={name,s,a,r,custom,shot:p&&[p.offsetX,p.offsetY,p.speed,p.vy||0,p.life]};
                }
            }
            if(bodies){
                const base=Object.fromEntries(Object.entries(spec.animations).filter(([state])=>!spec.moves[state]));
                pack.clips={...base,...pack.clips};
            }
            console.log(key,Object.keys(pack.clips).length,'complete sequences');
        }
    }
    return {data,art};
}
