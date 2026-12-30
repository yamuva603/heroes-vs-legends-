import assert from 'node:assert/strict';
import {motionSheet} from '../roster-showcase/motion-sheet.mjs';

import {useNativeArt} from '../native-art/apply.mjs';
import {outlines} from '../roster-showcase/outlines.mjs';

const dir='design/guy-playtest/';
// Register each drawing to the existing grounded pivot. The three airborne
// drawings use a virtual floor measured from the belt, not the tucked toes.
const poses=[
    [224,418,.41],[668,416,.41],[1103,418,.41],[1542,418,.41],
    [211,854,.41],[656,829,.41],[1094,866,.41],[1550,861,.41],
    [219,412,.434],[656,412,.434],[1100,410,.434],[1558,411,.434],
    [216,852,.434],[649,854,.434],[1060,854,.434],[1547,855,.434]
];

export function sheet(){return motionSheet(dir,poses,['guard','steps'])}

export function prepare(build){
    const {data,art}=build;
    for(const key of Object.keys(data))if(key!=='guy')delete data[key];
    useNativeArt(build);
    const {frames,bytes}=sheet(),{clips,info}=data.guy;
    art[frames[0].image]='data:image/png;base64,'+bytes.toString('base64');
    function set(name,seq){
        const clip=clips[name];
        const next=seq.map(([n,ticks])=>({...frames[n],ticks}));
        const duration=list=>list.reduce((s,f)=>s+f.ticks,0);
        assert.equal(duration(next),duration(clip.frames),name);
        clips[name]={...clip,frames:next};
    }
    set('idle',[[0,16],[1,18],[0,12]]);
    set('walk',[[8,4],[9,3],[11,4],[10,3]]);
    set('back-walk',[[10,3],[11,4],[9,3],[8,4]]);
    set('jump',[[4,13],[5,11],[6,16]]);
    set('land',[[7,2],[2,2]]);
    set('crouch',[[2,8]]);
    set('block-low',[[3,9]]);
    // Keep active ticks, sword reach, bolt release and effect layers intact.
    for(const name of ['hp','advancing-cut','retreating-cut','twin-cut','twin-cut:super','veil-cut']){
        const {s,a,r}=info[name],seq=clips[name].frames;
        const place=(tick,i)=>{seq[tick]={...seq[tick],...frames[i]}};
        for(let i=0;i<s;i++)place(i,i<s*.45?12:13);
        for(let i=0;i<r;i++)place(s+a+i,i<r*.4?14:i<r*.78?15:0);
    }
    return outlines(build);
}
