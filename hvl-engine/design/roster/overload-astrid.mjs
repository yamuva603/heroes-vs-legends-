// Register transparent atlas cells against a shared world-space floor.
// Re-running this file keeps the game's frame timing and per-cel collision data.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {validate} from '../../core/engine.mjs';
import {registerNormals} from './normals.mjs';
const file=new URL('../../project.json',import.meta.url);
const project=JSON.parse(readFileSync(file));
const overload=project.characters.find(c=>c.id==='overload');
const astrid=project.characters.find(c=>c.id==='astrid');

const movement='stride run low jump guard hit down getup falling';
const attacks='jab knee kick poke sweep rise fly dive reach';
const walk='step pass plant lowGuard tumble lowHit';
function register(fighter,anchor){
    const poses={};
    // Each tuple gives the center of balance, sole line and optional scale
    // in source pixels. Airborne poses use a virtual floor below the pelvis.
    function sheet(image,names,rows,columns,k,roots){
        names.split(' ').forEach((pose,i)=>{
            if(pose==='-')return;
            const row=Math.floor(i/3),col=i%3;
            const [root,floor,scale=k]=roots[i];
            const xs=columns[row],x=xs[col],y=rows[row];
            const factor=scale/fighter.scale;
            poses[pose]={image:'assets/'+fighter.id+'/'+image+'.png',pose,anchor,
                crop:[x,y,xs[col+1]-x,rows[row+1]-y],
                offset:[anchor[0]+x-root,anchor[1]+y-floor],scaleX:factor,scaleY:factor};
        });
    }
    function bind(map){
        for(const [state,clip] of Object.entries(fighter.animations)){
            const names=map[state]?.split(' ');
            assert.equal(names?.length,clip.frames.length,fighter.id+' '+state);
            let tick=0;
            const move=fighter.moves[state];
            clip.frames=clip.frames.map(({ticks,hurtboxes,hitboxes},i)=>{
                const pose=poses[names[i]];
                assert.ok(pose,state+' missing '+names[i]);
                const phase=move?(tick<move.startup?'startup':tick<move.startup+move.active?'contact':'recovery'):null;
                tick+=ticks;
                return {...pose,ticks,...(phase?{phase}:{}),...(hurtboxes?{hurtboxes}:{}),...(hitboxes?{hitboxes}:{})};
            });
            if(move)assert.equal(tick,move.startup+move.active+move.recovery,state);
            fighter.animationRequirements[state]={frames:names.length,placeholder:false};
        }
        fighter.smoothSprites=true;
    }
    return {sheet,bind};
}
const shared={
    crouch:'low',block:'guard','block-low':'lowGuard',hit:'hit','reaction-low-hit':'lowHit',
    'reaction-launch':'hit','reaction-fall':'tumble',knockdown:'down',rise:'getup low',
    'recovery-roll':'tumble getup'
};
{
    const {sheet,bind}=register(overload,[220,280]);
    sheet('mobility',movement,[0,340,690,1024],[[0,492,1004,1536],[0,500,1000,1536],[0,510,1000,1536]],.505,
        [[242,326],[772,322],[1195,323],[265,681],[738,674],[1269,672],[224,979,.54],[741,984],[1255,1000]]);
    sheet('strikes',attacks,[0,337,680,1024],[[0,512,1024,1536],[0,531,1040,1536],[0,518,1016,1536]],.5,
        [[249,335],[739,335],[1220,334],[207,656],[729,657],[1242,667],[236,997],[730,1015],[1230,1007]]);
    sheet('technique','breathe sink advance gather fire rush leap chop brace',[0,336,670,1024],
        [[0,512,1024,1536],[0,480,995,1536],[0,484,1024,1536]],.5,
        [[229,331],[735,331],[1243,332],[223,663],[740,661],[1272,661],[269,1030],[725,1001],[1257,1003]]);
    sheet('footwork',walk,[0,527,1024],[[0,524,993,1536],[0,441,1006,1536]],.331,
        [[257,508],[726,509],[1273,510],[220,999],[699,976,.35],[1269,999]]);
    sheet('specials','stampUp stamp shin sky airJab airKnee',[0,430,1024],
        [[0,453,978,1536],[0,451,1035,1536]],.389,
        [[237,424],[774,422],[1223,420],[225,1005],[779,961],[1264,981,.35]]);
    // The six approved sword drawings retain the original Tokyo study's registration.
    for(const [source,names,split,roots] of [
        ['pair','ready slash',830,[[350,754],[1130,754]]],
        ['windup','coil finish',780,[[448,754],[1147,754]]],
        ['return','lift reset',970,[[318,764],[1286,764]]]
    ])sheet('arcade-'+source,names,[0,793],[[0,split,1983]],160/702,roots);
    delete overload.motionSource;
    overload.renderMode='2d-atlas';
    Object.assign(overload.moves.hp,{name:'Crimson Slash',box:{x:44,y:-109,w:138,h:37}});
    overload.moves['air-hp'].name='Meteor Cut';
    overload.moves['crouch-lp'].name='Low Point';
    overload.moves['crouch-hp'].name='Rising Edge';
    bind({...shared,
        idle:'ready ready breathe breathe ready ready sink sink',
        walk:'plant advance pass stride step stride pass advance',
        'back-walk':'step stride pass advance plant advance pass stride',
        dash:'run',backdash:'advance',jump:'leap jump airKnee',land:'lowGuard','block-air':'jump',
        'reaction-launch':'falling',
        lp:'ready sink advance jab jab advance sink ready',
        hp:'ready coil lift slash finish reset advance ready',
        lk:'ready advance stampUp knee knee stampUp advance ready',
        hk:'sink stampUp knee kick kick knee advance ready',
        'crouch-lp':'lowGuard brace low poke poke low brace lowGuard',
        'crouch-hp':'lowGuard brace coil rise sky lift reset ready',
        'crouch-lk':'low lowGuard brace shin shin brace lowGuard low',
        'crouch-hk':'low lowGuard brace sweep sweep shin brace low',
        'air-lp':'jump leap airKnee airJab airJab airKnee jump jump',
        'air-hp':'airKnee leap jump dive dive jump leap airKnee',
        'air-lk':'jump jump leap airKnee airKnee leap jump jump',
        'air-hk':'jump leap airKnee fly fly airKnee jump jump',
        throw:'sink advance rush reach jab stamp reset ready',
        'reverse-throw':'advance rush reach jab stamp reset ready',
        'air-throw':'jump leap airKnee airJab airJab dive jump airKnee',
        'reverse-air-throw':'jump airKnee airJab airJab dive jump airKnee',
        special:'ready sink gather gather fire fire gather ready',
        'piston-rush':'sink rush run jab reach stamp advance ready',
        'reactor-stomp':'ready advance knee stampUp stamp stamp sink ready',
        'pulse-beam':'sink gather gather fire fire gather sink ready',
        'reactor-charge':'ready sink advance run rush stamp sink ready',
        'pulse-blast':'lowGuard brace coil lift sky rise reset advance ready'
    });
}
{
    const {sheet,bind}=register(astrid,[120,236]);
    // Centre of the upper back in each source drawing. The third value
    // selects the folded, extended or airborne set of feather drawings.
    astrid.wings={image:'assets/astrid/valkyrie-wings.png',mounts:{
        ready:[221,104],inhale:[730,96],exhale:[1242,105],
        step:[231,147],pass:[718,135],plant:[1220,146],stride:[221,86],
        guard:[710,431],hit:[1201,436,'fall'],lowHit:[1252,745,'low'],
        run:[786,91,'rush'],low:[1228,141,'low'],lowGuard:[183,739,'low'],
        jump:[247,448,'jump'],down:[113,923,'down'],getup:[733,830,'low'],tumble:[594,645,'fall'],
        jab:[202,131,'strike'],knee:[751,104],kick:[1202,104,'strike'],
        poke:[170,488,'low'],sweep:[662,480,'low'],rise:[1204,470,'rise'],
        fly:[178,755,'rush'],dive:[732,763,'dive'],reach:[1234,798,'strike'],
        level:[207,460,'strike'],wind:[720,435,'strike'],release:[1215,435,'rush'],
        ascend:[214,791,'rise'],lance:[693,769,'rush'],hover:[1240,739,'soar'],
        lower:[210,185,'low'],floor:[712,232,'low'],follow:[1150,172,'low'],
        pillar:[195,651,'rise'],cast:[672,618,'soar'],plunge:[1257,660,'dive'],
        'normal-lp':[1228,101],'normal-mp':[212,135,'strike'],'normal-mk':[705,101,'strike'],
        'normal-crouch-mp':[167,494,'low'],'normal-crouch-mk':[655,482,'low'],
        'normal-air-mp':[214,748,'dive'],'normal-air-mk':[701,750,'rush'],'normal-air-lk':[1238,769,'jump']
    }};
    // The final mobility drawing was rejected. Falling uses the dedicated footwork pose.
    sheet('mobility','stride run low jump guard hit down getup -',[0,330,677,1024],
        [[0,470,995,1536],[0,500,1015,1536],[0,536,979,1536]],.526,
        [[255,327],[753,319],[1234,313],[254,670],[748,669],[1281,669],[218,968,.55],[745,996]]);
    sheet('strikes',attacks,[0,337,665,1024],[[0,546,995,1536],[0,529,1032,1536],[0,542,1000,1536]],.542,
        [[206,332],[751,332],[1224,332],[198,646],[715,645],[1220,650],[212,985],[726,997,.51],[1230,1009]]);
    sheet('technique','ready inhale exhale level wind release ascend lance hover',[0,332,646,1024],
        [[0,512,1024,1536],[0,531,1024,1536],[0,490,1046,1536]],.56,
        [[254,325],[766,325],[1278,325],[205,640,.54],[752,643,.54],[1258,642,.54],[229,1016,.5],[700,1004,.535],[1264,987,.508]]);
    sheet('footwork',walk,[0,510,1024],[[0,524,985,1536],[0,434,1045,1536]],.382,
        [[262,478],[753,477],[1261,479],[223,976],[711,987],[1264,974]]);
    sheet('specials','lower floor follow pillar cast plunge',[0,416,1024],
        [[0,505,1006,1536],[0,461,984,1536]],.447,
        [[224,401],[683,400],[1179,401],[191,1002,.405],[720,949,.402],[1200,936,.43]]);
    // Wind up for twelve ticks, then show the empty throwing hand as the spear leaves.
    const special=astrid.animations.special.frames;
    [4,8,8,6,6].forEach((ticks,i)=>special[i].ticks=ticks);
    bind({...shared,
        idle:'ready inhale ready exhale',walk:'step pass plant stride','back-walk':'plant pass step',
        dash:'run stride',backdash:'stride pass',jump:'jump hover',land:'lowGuard low','block-air':'jump',
        lp:'ready guard jab guard ready',hp:'ready level jab level ready',lk:'ready step knee step ready',
        hk:'ready knee kick knee ready','crouch-lp':'low poke low','crouch-lk':'low sweep low',
        'crouch-hp':'low rise pillar ready','crouch-hk':'low lower floor follow low',
        'air-lp':'jump lance dive jump','air-hp':'jump dive lance hover',
        'air-lk':'jump knee jump','air-hk':'jump fly jump hover',
        throw:'guard reach ready','reverse-throw':'guard reach ready',
        'air-throw':'jump cast hover','reverse-air-throw':'jump cast hover',
        special:'ready wind release release ready',ascension:'low rise ascend hover',
        wingspear:'hover lance jump','wing-shot':'hover cast hover',
        'seraph-pillar':'low rise pillar ascend hover ready','starfall-dive':'jump plunge low'
    });
}
registerNormals(project);
validate(project);
writeFileSync(file,JSON.stringify(project)+'\n');
