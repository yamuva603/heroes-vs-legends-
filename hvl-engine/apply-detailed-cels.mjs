import {readFile,writeFile,access} from 'node:fs/promises';

const file=new URL('./project.json',import.meta.url);
const project=JSON.parse(await readFile(file,'utf8'));
const guy=project.characters.find(character=>character.id==='guy');
const cel=(pose,ticks,regions)=>({
    image:'assets/guy/detail-'+pose+'.png',anchor:[144,236],ticks,
    ...(regions?.length?{hitboxes:regions}:{}),
});
const box=(x,y,w,h)=>({x,y,w,h});
const sword=[box(72,-134,66,13)];
const knee=[box(26,-104,45,36)];
const highKick=[box(48,-107,74,34)];
const launcher=[box(22,-119,43,60),box(47,-157,33,50),box(76,-169,21,44)];
const lowSword=[box(40,-64,90,27)];
const airKick=[box(24,-92,69,44)];
const grab=[box(26,-112,46,54)];
const moves=[
    ['lk','ready','knee','ready',knee],
    ['hp','windup','strike','recover',sword],
    ['hk','ready','long-kick','land',highKick],
    ['crouch-lp','crouch','low-cut','crouch',lowSword],
    ['crouch-lk','crouch','knee','crouch',knee],
    ['crouch-hp','crouch','launcher','recover',launcher],
    ['crouch-hk','crouch','long-kick','crouch',highKick],
    ['air-lp','jump','strike','jump',sword],
    ['air-lk','jump','air-kick','jump',airKick],
    ['air-hp','jump','strike','jump',sword],
    ['air-hk','jump','long-kick','jump',highKick],
    ['special','ready','crossbow','ready',[]],
    ['throw','grab-windup','grab','grab-release',grab],
];
for(const [moveId,first,active,last,regions] of moves){
    const move=guy.moves[moveId];
    guy.animations[moveId]={frames:[cel(first,move.startup),cel(active,move.active,regions),cel(last,move.recovery)]};
    if(moveId.startsWith('crouch-'))for(const frame of guy.animations[moveId].frames)
        frame.hurtboxes=guy.animations.crouch.frames[0].hurtboxes;
    guy.animationRequirements[moveId]={frames:3,placeholder:true};
}
guy.animations.backdash={frames:[cel('step-a',2),cel('step-b',4),cel('ready',2)]};
guy.animations.knockdown={frames:[{...cel('fall',18),hurtboxes:[box(-54,-43,103,43)]}]};
guy.animations.rise={frames:[cel('land',5),cel('crouch',3),cel('ready',2)]};
guy.animationRequirements.backdash={frames:3,placeholder:true};
guy.animationRequirements.knockdown={frames:1,placeholder:true};
guy.animationRequirements.rise={frames:3,placeholder:true};
guy.moves.special.projectile.offsetX=84;
guy.moves.special.projectile.offsetY=-139;
guy.moves.throw.cancelRules=[];
for(const clip of Object.values(guy.animations))for(const frame of clip.frames)
    await access(new URL(frame.image,import.meta.url));
await writeFile(file,JSON.stringify(project)+'\n');
