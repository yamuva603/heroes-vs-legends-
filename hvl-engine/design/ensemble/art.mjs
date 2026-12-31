import {prepare as b} from '../b-playtest/art.mjs';
import {prepare as guy} from '../guy-playtest/art.mjs';
import {prepare as pulseforge} from '../pulseforge-playtest/art.mjs';
import {outlines} from '../roster-showcase/outlines.mjs';
import {useNativeArt} from '../native-art/apply.mjs';
import {settings,sheet} from './sheet.mjs';
import {steady} from './idle.mjs';
import assert from 'node:assert/strict';

export function prepare(build){
    const rest={...build.data},combined={};
    for(const prepareOne of [b,guy,pulseforge]){
        const part={data:{...rest},art:{...build.art}};
        prepareOne(part);
        Object.assign(combined,part.art);
        for(const k in part.data)delete rest[k];
    }
    useNativeArt({data:rest,art:build.art});
    Object.assign(build.art,combined);
    for(const [id,pack] of Object.entries(rest)){
        const {clips,info}=pack;
        const {frames,mounts,bytes}=sheet(id,clips.idle.frames[0].anchor);
        build.art[frames[0].image]='data:image/png;base64,'+bytes.toString('base64');
        Object.assign(pack.mounts,mounts);
        function set(name,poses){
            const clip=clips[name],length=clip.frames.reduce((s,f)=>s+f.ticks,0);
            assert(length>=poses.length,id+' '+name);
            const at=i=>Math.floor(i*length/poses.length);
            clips[name]={...clip,frames:poses.map((n,i)=>({...frames[n],ticks:at(i+1)-at(i)}))};
        }
        set('idle',[0,1]);
        set('walk',[4,5,6,7]);
        set('back-walk',[7,6,5,4]);
        set('dash',[12,13,13,15]);
        set('backdash',[12,7,6,0]);
        set('jump',[8,9,10]);
        set('land',[11,2]);
        set('crouch',[2]);
        set('block-low',[3]);
        set('block',[1]);
        const move=settings[id][2],{s,a,r}=info[move],seq=clips[move].frames;
        assert.equal(s+a+r,seq.length);
        for(let i=0;i<seq.length;i++){
            // Gatebreaker's long hit needs its original extended claymore.
            if(id==='lion-blade'&&i>=s&&i<s+a)continue;
            const n=i<s?(i<s*.4?1:12):i<s+a?14:i<s+a+r*.6?15:i<s+a+r*.85?2:0;
            seq[i]={...seq[i],...frames[n]};
        }
        // Keep the downward finish of the cleave, jab or slash, but show
        // the extended weapon while it can connect. Only borrow the body,
        // never a special's energy, projectile or timeline.
        const extension={astrid:'dawn-lance',overload:'ember-rush',
            'synth-dual-saber':'twin-thrust','lion-blade':'claymore'}[id];
        if(extension){
            const heavy=clips.hp.frames,at=info.hp.s,until=at+info.hp.a;
            const source=extension==='claymore'?frames[14]:clips[extension].frames[info[extension].s];
            const {layers,ticks,...body}=source;
            const finish=heavy[at];
            for(let t=at;t<until;t++)heavy[t]={...heavy[t],...body};
            for(let t=until;t<until+Math.min(3,info.hp.r);t++){
                const {layers,ticks,...lower}=finish;
                heavy[t]={...heavy[t],...lower};
            }
        }
    }
    for(const [id,pack] of Object.entries(build.data)){
        steady(id,pack,build.art);
        pack.isolated=true;
    }
    return outlines(build);
}
