// Every frame B's two combat styles use (docs/B-STYLES.md), posed on the purple
// stance rig (cutout-rig.mjs). Names match the files project.json plays from
// assets/b/ (Violet) and assets/b/alter/ (Crimson, recoloured), so the clips,
// timings and hitboxes stay as they are.
// Violet fights empty-handed: Wing Chun palms, Muay Thai elbows and kicks; the
// katana stays sheathed at his hip until Crescent Iai. Crimson draws the blade
// for his normals and sword specials; the sheath stays at the hip, empty.
import {CUTOUT_POSES as P} from './cutout-poses.mjs';

// Blend two poses (angles and offsets) by t; sword only when both hold it.
export function mix(a,b,t){
    const out={};
    for(const key of new Set([...Object.keys(a),...Object.keys(b)])){
        const x=a[key],y=b[key];
        if(typeof x==='number'&&typeof y==='number')out[key]=x+(y-x)*t;
        else if(key==='sword')continue;
        else out[key]=t<.5?(x??y):(y??x);
    }
    if(a.sword!==undefined&&b.sword!==undefined)out.sword=a.sword+(b.sword-a.sword)*t;
    else if((t<.5?a:b).sword!==undefined)out.sword=(t<.5?a:b).sword;
    return out;
}
const C={squat:.17,squatWide:1.24,lean:4};
const AIR={squat:.14,squatWide:1.02},TUCK=82;
const ready=P.ready,crouch=P.crouch;

// Violet strikes.
const elbowLoad={rot:-5,x:-10,leg:80,lU:150,lF:-30};
const elbow={rot:9,x:30,leg:72,lU:-4,lF:178};
const elbowFollow={rot:5,x:16,leg:76,lU:10,lF:-140};
const teepChamber={rot:-8,leg:20,lU:40,lF:-70};
const teep={rot:-16,x:14,leg:-4,lU:55,lF:-40};
const risingElbowLoad={...C,lU:110,lF:-110};
const risingElbow={rot:-6,y:-22,sy:1.02,leg:76,lU:-80,lF:150};
const divingElbowLoad={...AIR,leg:TUCK,rot:-6,lU:-70,lF:-150};
const divingElbow={...AIR,leg:TUCK,rot:18,lU:60,lF:-120};
const parry={rot:-4,x:-6,leg:82,lU:-40,lF:-100};
const parryHold={rot:-2,leg:82,lU:-30,lF:-90};
const twinPalm={rot:8,x:22,leg:70,lU:-2,lF:-6};
const blastLoad={rot:-6,x:-12,sy:.97,leg:82,lU:110,lF:175};
// Crimson cuts (blade along `sword`).
const cut=(pose,sword)=>({...pose,sword});
const cleaveLoad={rot:-7,x:-12,sy:.98,leg:82,lU:-95,lF:-120,sword:-130};
const cleave={rot:11,x:28,leg:70,lU:35,lF:15,sword:55};
const cleaveFollow={rot:6,x:18,leg:74,lU:55,lF:40,sword:85};
const lowEdge={rot:4,x:16,sy:.95,leg:70,lU:30,lF:25,sword:22};
const scytheLoad={rot:-10,x:-10,leg:80,lU:130,lF:110,sword:175};
const scythe={rot:10,x:26,leg:66,lU:-15,lF:-8,sword:-14};
const lowDraw={...C,rot:3,leg:70,lU:20,lF:15,sword:12};
const ankleCut={...C,legFree:true,rot:2,leg:40,lU:45,lF:40,sword:35};
const reapLoad={squat:.28,squatWide:1.1,leg:62,lU:110,lF:100,sword:165};
const reap={sy:.7,sx:1.08,rot:8,leg:10,lU:25,lF:25,sword:18};
const skyEdge={...AIR,leg:TUCK,rot:5,lU:10,lF:0,sword:-12};
const airSlice={...AIR,leg:TUCK,rot:8,lU:35,lF:35,sword:40};
const descendingCut={...AIR,leg:TUCK,rot:12,lU:60,lF:75,sword:95};
const reversal={rot:-5,x:-6,leg:82,lU:-35,lF:-75,sword:-70};
const reversalStrike={rot:9,x:24,leg:72,lU:5,lF:0,sword:-6};

// Shared by both styles: movement, defence, reactions, throws, magic.
const SHARED={
    'idle-1':P.ready,'idle-2':P['ready-b'],'idle-3':P['ready-c'],'idle-4':P['ready-d'],
    'walk-1':P['walk-a'],'walk-2':P['walk-b'],'walk-3':P['walk-c'],'walk-4':P['walk-d'],
    'back-walk-1':P['walk-d'],'back-walk-2':P['walk-c'],'back-walk-3':P['walk-b'],'back-walk-4':P['walk-a'],
    'dash-1':mix(ready,P.dash,.4),'dash-2':P.dash,'dash-3':mix(P.dash,ready,.35),
    'backdash-1':mix(ready,P.backdash,.5),'backdash-2':P.backdash,'backdash-3':P.land,
    'crouch-1':mix(ready,crouch,.5),'crouch-2':crouch,
    'jump-1':P['jump-rise'],'jump-2':P.jump,'jump-3':mix(P.jump,P['jump-fall'],.5),'jump-4':P['jump-fall'],
    'land-1':P.land,'land-2':mix(P.land,ready,.5),
    'block-1':P.guard,'block-low-1':P['guard-low'],'block-air-1':P['guard-air'],
    'hit-1':P.hit,'hit-2':mix(P.hit,ready,.45),'reaction-low-hit-1':P['low-hit'],
    'reaction-launch-1':P['air-hit'],'reaction-launch-2':mix(P['air-hit'],P.fall,.5),
    'reaction-fall-1':P.fall,'reaction-fall-2':mix(P.fall,P.down,.6),
    'knockdown-1':mix(P.fall,P.down,.5),'knockdown-2':P.down,
    'rise-1':P.down,'rise-2':mix(P.down,P.rise,.6),'rise-3':P.rise,'rise-4':mix(P.rise,ready,.6),
    'recovery-roll-1':P.roll,'recovery-roll-2':{...P.roll,rot:-220},'recovery-roll-3':P.rise,
    'throw-startup':P['grab-load'],'throw-contact':P.grab,'throw-recovery':P.toss,'throw-recovery-2':mix(P.toss,ready,.5),
    'reverse-throw-startup':P['grab-load'],'reverse-throw-contact':P.grab,'reverse-throw-recovery':{...P.toss,rot:6,x:-30},
    'reverse-throw-recovery-2':mix(P.toss,ready,.5),
    'air-throw-startup':P['air-grab'],'air-throw-contact':{...P['air-grab'],rot:9},'air-throw-recovery':{...AIR,leg:TUCK,rot:-8,lU:-40,lF:-80},
    'air-throw-recovery-2':P['jump-fall'],
    'reverse-air-throw-startup':P['air-grab'],'reverse-air-throw-contact':{...P['air-grab'],rot:9},
    'reverse-air-throw-recovery':{...AIR,leg:TUCK,rot:8,lU:-40,lF:-80},'reverse-air-throw-recovery-2':P['jump-fall'],
    'arcane-lance-startup':P['beam-load'],'arcane-lance-contact':P['beam-fire'],'arcane-lance-recovery':mix(P['beam-fire'],ready,.4),
    'arcane-lance-recovery-2':mix(P['beam-fire'],ready,.75),
    // Crescent Iai: both styles draw the katana for it.
    'crescent-iai-startup':P['iai-load'],'crescent-iai-contact':P['iai-dash'],'crescent-iai-recovery':P['iai-end'],
    'crescent-iai-recovery-2':mix(P['iai-end'],ready,.6),
    'alter-awakening-startup':mix(ready,P['awaken-load'],.4),'alter-awakening-startup-2':P['awaken-load'],
    'alter-awakening-startup-3':{...P['awaken-load'],sy:.88},'alter-awakening-startup-4':mix(P['awaken-load'],P.awaken,.5),
    'alter-awakening-contact':P.awaken,'alter-awakening-recovery':mix(P.awaken,ready,.4),'alter-awakening-recovery-2':mix(P.awaken,ready,.8),
    'crimson-cataclysm-startup':P['iai-load'],'crimson-cataclysm-startup-2':cut(P['beam-load'],170),
    'crimson-cataclysm-startup-3':{...cleaveLoad},'crimson-cataclysm-contact':{...cleave,x:40},
    'crimson-cataclysm-recovery':cleaveFollow,'crimson-cataclysm-recovery-2':P['iai-end'],
    'crimson-cataclysm-recovery-3':mix(P['iai-end'],ready,.5),'crimson-cataclysm-recovery-4':mix(P['iai-end'],ready,.85),
};

export const VIOLET={...SHARED,
    'lp-startup':P['palm-load'],'lp-contact':P.palm,'lp-recovery':mix(P.palm,ready,.5),
    'hp-startup':elbowLoad,'hp-contact':elbow,'hp-recovery':elbowFollow,'hp-recovery-2':mix(elbowFollow,ready,.6),
    'lk-startup':teepChamber,'lk-contact':teep,'lk-recovery':teepChamber,'lk-recovery-2':mix(teepChamber,ready,.6),
    'hk-startup':P['round-load'],'hk-contact':P['round-kick'],'hk-recovery':P['round-load'],'hk-recovery-2':mix(P['round-load'],ready,.6),
    'crouch-lp-startup':mix(crouch,P['crouch-palm'],.4),'crouch-lp-contact':P['crouch-palm'],'crouch-lp-recovery':crouch,
    'crouch-lk-startup':mix(crouch,P['crouch-kick'],.4),'crouch-lk-contact':P['crouch-kick'],'crouch-lk-recovery':crouch,
    'crouch-hp-startup':risingElbowLoad,'crouch-hp-contact':risingElbow,'crouch-hp-recovery':mix(risingElbow,crouch,.5),
    'crouch-hp-recovery-2':crouch,
    'crouch-hk-startup':P['sweep-load'],'crouch-hk-contact':P.sweep,'crouch-hk-recovery':P['sweep-load'],'crouch-hk-recovery-2':crouch,
    'air-lp-startup':P.jump,'air-lp-contact':P['air-palm'],'air-lp-recovery':P['air-palm'],'air-lp-recovery-2':P['jump-fall'],
    'air-lk-startup':P.jump,'air-lk-contact':P['air-knee'],'air-lk-recovery':P['jump-fall'],
    'air-hp-startup':divingElbowLoad,'air-hp-contact':divingElbow,'air-hp-recovery':divingElbow,'air-hp-recovery-2':P['jump-fall'],
    'air-hk-startup':P.jump,'air-hk-contact':P['air-kick'],'air-hk-recovery':P['air-kick'],'air-hk-recovery-2':P['jump-fall'],
    // Violet Blast: both palms load, then push out.
    'special-startup':blastLoad,'special-contact':twinPalm,'special-recovery':mix(twinPalm,ready,.5),
    // Still Water: a high open-palm parry, then a short palm answer.
    'still-water-startup':parry,'still-water-contact':parryHold,'still-water-recovery':mix(P.palm,ready,.4),
    // Chain Palms: lead palm in and out.
    'violet-flurry-startup':P['palm-load'],'violet-flurry-contact':P['flurry-a'],'violet-flurry-contact-2':P['flurry-b'],
    'violet-flurry-contact-3':P['flurry-a'],'violet-flurry-contact-4':P['flurry-b'],
    'violet-flurry-recovery':mix(P['flurry-a'],ready,.5),'violet-flurry-recovery-2':P['ready-b'],
};

export const CRIMSON={...SHARED,
    // Scarlet Draw: hand to the hilt, quick draw across.
    'lp-startup':P['draw-load'],'lp-contact':P['draw-slash'],'lp-recovery':mix(P['draw-slash'],P['slash-follow'],.5),
    'hp-startup':cleaveLoad,'hp-contact':cleave,'hp-recovery':cleaveFollow,'hp-recovery-2':cut(mix(cleaveFollow,ready,.6),80),
    'lk-startup':cut(mix(ready,lowEdge,.4),40),'lk-contact':lowEdge,'lk-recovery':cut(mix(lowEdge,ready,.4),30),
    'lk-recovery-2':cut(mix(lowEdge,ready,.8),40),
    'hk-startup':scytheLoad,'hk-contact':scythe,'hk-recovery':P['slash-follow'],'hk-recovery-2':cut(mix(P['slash-follow'],ready,.6),-50),
    'crouch-lp-startup':cut({...C,lU:60,lF:50},40),'crouch-lp-contact':lowDraw,'crouch-lp-recovery':cut({...C,lU:40,lF:30},30),
    'crouch-lk-startup':cut({...C,lU:70,lF:60},60),'crouch-lk-contact':ankleCut,'crouch-lk-recovery':cut({...C,lU:50,lF:40},45),
    'crouch-hp-startup':P['rise-load'],'crouch-hp-contact':P['rise-slash'],'crouch-hp-recovery':P['slash-follow'],
    'crouch-hp-recovery-2':cut(crouch,60),
    'crouch-hk-startup':reapLoad,'crouch-hk-contact':reap,'crouch-hk-recovery':cut(P['sweep-load'],150),'crouch-hk-recovery-2':cut(crouch,60),
    'air-lp-startup':cut({...AIR,leg:TUCK,lU:60,lF:30},60),'air-lp-contact':skyEdge,'air-lp-recovery':skyEdge,
    'air-lp-recovery-2':cut(P['jump-fall'],60),
    'air-lk-startup':cut({...AIR,leg:TUCK,lU:-20,lF:-60},-60),'air-lk-contact':airSlice,'air-lk-recovery':cut(P['jump-fall'],70),
    'air-hp-startup':P['air-slash-load'],'air-hp-contact':P['air-slash'],'air-hp-recovery':P['air-slash'],
    'air-hp-recovery-2':cut(P['jump-fall'],80),
    'air-hk-startup':cut({...AIR,leg:TUCK,rot:-8,lU:-60,lF:-90},-110),'air-hk-contact':descendingCut,'air-hk-recovery':descendingCut,
    'air-hk-recovery-2':cut(P['jump-fall'],90),
    // Cinder Fall: the same two-palm cast as Violet Blast.
    'special-startup':blastLoad,'special-contact':twinPalm,'special-recovery':mix(twinPalm,ready,.5),
    // Blade Reversal: blade raised to catch, then a short cut.
    'still-water-startup':reversal,'still-water-contact':reversal,'still-water-recovery':reversalStrike,
    // Crimson Flurry: alternating cuts.
    'violet-flurry-startup':P['draw-load'],'violet-flurry-contact':P['draw-slash'],'violet-flurry-contact-2':P['slash-follow'],
    'violet-flurry-contact-3':scythe,'violet-flurry-contact-4':cleave,
    'violet-flurry-recovery':cleaveFollow,'violet-flurry-recovery-2':cut(mix(cleaveFollow,ready,.7),80),
    'arcane-lance-startup':cut(P['beam-load'],175),'arcane-lance-contact':cut(P['beam-fire'],-2),
    'arcane-lance-recovery':cut(mix(P['beam-fire'],ready,.4),20),'arcane-lance-recovery-2':cut(mix(P['beam-fire'],ready,.75),50),
};
