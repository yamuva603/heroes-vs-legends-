import assert from 'node:assert/strict';
import {motionSheet} from '../roster-showcase/motion-sheet.mjs';
import {useNativeArt} from '../native-art/apply.mjs';
import {outlines} from '../roster-showcase/outlines.mjs';

const id='pulseforge-reactor';
// Local pivot, floor, scale and optional source bounds. In flight the
// reference is the belt. For Stomp the extended sole meets the attack box.
const poses=[
    [230,400,.434],[676,400,.434],[1101,400,.434],[1546,400,.434,[1390,110,1684,422]],
    [221,840,.416],[658,814,.434],[1100,833,.42],[1546,836,.434,[1375,550,1710,850]],
    [218,403,.45],[675,402,.45],[1115,404,.44],[1550,403,.433],
    [198,831,.45],[642,832,.45],[1095,831,.45],[1572,834,.45],
    [213,410,.42],[677,383,.42],[1064,420,.41],[1516,411,.43],
    [222,867,.41,[60,445,340,838]],[642,853,.43,[470,446,840,850]],[1031,839,.43,[860,555,1290,845]],[1537,837,.43]
];
export const sheet=()=>motionSheet('design/pulseforge-playtest/',poses,['guard','steps','air']);

export function prepare(build){
    const {data,art}=build;
    for(const key of Object.keys(data))if(key!==id)delete data[key];
    useNativeArt(build);
    const {frames,bytes}=sheet(),{clips,info}=data[id];
    art[frames[0].image]='data:image/png;base64,'+bytes.toString('base64');
    function set(name,poses){
        const clip=clips[name];
        const next=poses.map(([i,ticks])=>({...frames[i],ticks}));
        const length=list=>list.reduce((s,f)=>s+f.ticks,0);
        assert.equal(length(next),length(clip.frames),name);
        clips[name]={...clip,frames:next};
    }
    set('idle',[[0,16],[1,18],[0,12]]);
    set('walk',[[8,3],[9,3],[10,3],[11,3]]);
    set('back-walk',[[11,3],[10,3],[9,3],[8,3]]);
    set('dash',[[12,1],[13,2],[14,3],[15,2]]);
    set('backdash',[[15,2],[10,2],[9,2],[0,2]]);
    set('crouch',[[2,8]]);
    set('block-low',[[3,9]]);
    set('jump',[[4,11],[5,11],[6,18]]);
    set('land',[[7,2],[2,2]]);
    // Retain each tick's original energy layer, pose ID, and timing.
    for(const [name,stages] of Object.entries({
        'reactor-stomp':[[16,17],[18],[19,2,0]],
        'jet-hammer':[[20,21],[22],[23,2,0]]
    })){
        const {s,a,r}=info[name],seq=clips[name].frames;
        for(let t=0;t<s+a+r;t++){
            const phase=t<s?0:t<s+a?1:2;
            const list=stages[phase],u=(t-[0,s,s+a][phase])/[s,a,r][phase];
            seq[t]={...seq[t],...frames[list[Math.floor(u*list.length)]]};
        }
    }
    const rush=clips['piston-rush'].frames,{s,a,r}=info['piston-rush'];
    for(let i=0;i<2;i++)rush[i]={...rush[i],...frames[12]};
    for(let i=s+a+r-3;i<s+a+r;i++)rush[i]={...rush[i],...frames[i===s+a+r-1?0:15]};
    return outlines(build);
}
