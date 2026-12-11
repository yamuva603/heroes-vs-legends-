import {mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {deflateSync} from 'node:zlib';
import {guyCoreClips,guyGeometry,guyMoves,guyPalette as col} from './guy-poses.mjs';

const root=new URL('./',import.meta.url);
const output=new URL('assets/guy/',root);
const projectFile=new URL('project.json',root);
const project=JSON.parse(await readFile(projectFile,'utf8'));
const cell=[320,256], anchor=[144,236], scale=1.72, columns=8;
const rawRows=[];
await mkdir(output,{recursive:true});
const individual=process.argv[2];
if(individual)await mkdir(individual,{recursive:true});

function crc(bytes){
    let value=0xffffffff;
    for(const byte of bytes){
        value^=byte;
        for(let i=0;i<8;i++)value=value>>>1^((value&1)?0xedb88320:0);
    }
    return (value^0xffffffff)>>>0;
}
function chunk(type,data){
    const prefix=Buffer.from(type),length=Buffer.alloc(4),checksum=Buffer.alloc(4);
    length.writeUInt32BE(data.length);checksum.writeUInt32BE(crc(Buffer.concat([prefix,data])));
    return Buffer.concat([length,prefix,data,checksum]);
}
function png(width,height,rgba){
    const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;
    const pixels=Buffer.alloc(height*(1+4*width));
    for(let y=0;y<height;y++)rgba.copy(pixels,y*(1+width*4)+1,y*width*4,(y+1)*width*4);
    return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),
        chunk('IDAT',deflateSync(pixels,{level:9})),chunk('IEND',Buffer.alloc(0))]);
}
function frame(key,index,count){
    const [width,height]=cell,pixels=Buffer.alloc(width*height*4);
    const map=([x,y])=>[anchor[0]+x*scale,anchor[1]+y*scale];
    const color=value=>Buffer.from([...Buffer.from(value.slice(1),'hex'),255]);
    function poly(points,fill){
        const vertices=points.map(map),rgba=color(fill);
        const x0=Math.floor(Math.min(...vertices.map(p=>p[0]))),x1=Math.ceil(Math.max(...vertices.map(p=>p[0])));
        const y0=Math.floor(Math.min(...vertices.map(p=>p[1]))),y1=Math.ceil(Math.max(...vertices.map(p=>p[1])));
        for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
            let inside=false;
            for(let i=0,j=vertices.length-1;i<vertices.length;j=i++){
                const [a,b]=vertices[i],[c,d]=vertices[j];
                if((b>y+.5)!==(d>y+.5)&&x+.5<(c-a)*(y+.5-b)/(d-b)+a)inside=!inside;
            }
            if(inside){
                if(x<1||x>=width-1||y<1||y>=height-1)throw Error('Clipped sprite '+key+' '+index);
                rgba.copy(pixels,(y*width+x)*4);
            }
        }
    }
    function limb(a,b,thickA,thickB,fill,highlight){
        const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)||1;
        const at=(point,width)=>[point[0]-dy*width/length,point[1]+dx*width/length];
        poly([at(a,thickA+1.3),at(b,thickB+1.3),at(b,-thickB-1.3),at(a,-thickA-1.3)],col.ink);
        poly([at(a,thickA),at(b,thickB),at(b,-thickB),at(a,-thickA)],fill);
        if(highlight)poly([at(a,-thickA*.75),at(b,-thickB*.74),at(b,-thickB*.25),at(a,-thickA*.18)],highlight);
    }
    const p=guyGeometry(key,index,count),{lean:l,hip:h,shoulder:s,head:[hx,hy]}=p;
    const foot=(point)=>{
        const [x,y]=point;
        poly([[x-6,y-6],[x+3,y-6],[x+13,y-2],[x+12,y],[x-7,y]],col.ink);
        poly([[x-5,y-5],[x+4,y-5],[x+10,y-2],[x-6,y-2]],col.light);
        poly([[x+1,y-5],[x+4,y-5],[x+2,y-2],[x-1,y-2]],col.dark);
    };
    const thigh=(knee,ankle,back)=>{
        limb([l+(back?-6:6),h],knee,back?11:13,9,back?col.dark:col.pants,col.fold);
        limb(knee,[ankle[0],ankle[1]-5],9,5,col.pants,col.fold);
        foot(ankle);
    };
    thigh(p.kneeBack,p.footBack,true);
    thigh(p.kneeFront,p.kickPoint??p.footFront,false);
    limb([l-12,s],p.rearHand,6,4,col.skin,col.light);
    poly([[l-16,s+3],[l-11,s-3],[l+10,s-3],[l+20,s+3],[l+17,s+17],[l+8,h+3],[l-10,h+3],[l-15,s+14]],col.ink);
    poly([[l-13,s+3],[l-9,s],[l+10,s],[l+17,s+4],[l+14,s+16],[l+6,h],[l-8,h],[l-12,s+13]],col.skin);
    poly([[l-9,s+2],[l+9,s+2],[l+14,s+7],[l+8,s+12],[l-3,s+11],[l-9,s+7]],col.light);
    poly([[l-9,s+13],[l-2,s+14],[l-4,h-2],[l-10,h-2]],col.shade);
    poly([[l+3,s+14],[l+10,s+14],[l+7,h-4],[l+2,h-2]],col.light);
    poly([[l-5,s+3],[l+6,s+3],[l+10,s+6],[l+2,s+7],[l-6,s+6]],col.shine);
    poly([[l+2,s+11],[l+9,s+10],[l+7,s+12],[l+1,s+14]],col.shade);
    poly([[l+1,s+18],[l+6,s+17],[l+5,s+20],[l+1,s+21]],col.shine);
    limb([l-15,s+6],[l+13,h+1],2,2,col.strap);
    poly([[l-13,h-5],[l+11,h-5],[l+14,h+2],[l-11,h+5]],col.red);
    poly([[l-12,h-4],[l+10,h-4],[l+11,h-1],[l-12,h]],col.redLight);
    poly([[l-5,h+1],[l+2,h+4],[l-2,h+19],[l-5,h+12],[l-10,h+16]],col.red);
    limb([hx-5,hy+8],[l+1,s+4],6,6,col.skin,col.light);
    poly([[hx-9,hy-6],[hx-5,hy-12],[hx+5,hy-12],[hx+12,hy-7],[hx+12,hy],[hx+15,hy+3],[hx+11,hy+6],[hx+9,hy+12],[hx-3,hy+11],[hx-9,hy+5]],col.ink);
    poly([[hx-7,hy-6],[hx-4,hy-10],[hx+4,hy-10],[hx+10,hy-6],[hx+10,hy],[hx+13,hy+3],[hx+9,hy+5],[hx+8,hy+10],[hx-3,hy+9],[hx-7,hy+4]],col.skin);
    poly([[hx-5,hy-5],[hx-2,hy-8],[hx+4,hy-8],[hx+9,hy-5],[hx+7,hy-2],[hx-3,hy-1]],col.light);
    poly([[hx+5,hy-1],[hx+11,hy-1],[hx+10,hy+1],[hx+5,hy+1]],col.ink);
    poly([[hx+8,hy],[hx+10,hy],[hx+9,hy+1],[hx+7,hy+1]],col.edge);
    poly([[hx+5,hy+7],[hx+10,hy+6],[hx+8,hy+8],[hx+5,hy+8]],col.shade);
    if(!p.bladeTip){
        limb([l-19,h+2],[l+14,h+9],2.2,2.8,col.dark,col.fold);
        limb([l+13,h+9],[l+24,h+11],2.2,2.2,col.red,col.guard);
    }
    if(!p.bow)limb([l-23,s+3],[l+3,h+1],3.2,2.1,col.wood,col.guard);
    limb([l+14,s+6],[(l+14+p.hand[0])/2+1,(s+p.hand[1])/2+11],5.8,4,col.skin,col.light);
    limb([(l+14+p.hand[0])/2+1,(s+p.hand[1])/2+11],p.hand,4.5,4,col.light,col.shine);
    if(p.bladeTip){
        const [x,y]=p.hand;
        limb([x-4,y+2],[x+3,y],2.8,2.8,col.red);
        limb([x+1,y-4],[x+4,y+4],2,2,col.guard);
        limb([x+4,y-1],p.bladeTip,2.6,.4,col.metal,col.edge);
    }
    if(p.bow){
        const [x,y]=p.bow;
        limb([x-12,y+5],[x+17,y+1],3,2,col.wood,col.guard);
        limb([x+5,y-8],[x+14,y+1],1.6,2,col.dark,col.metal);
        limb([x+14,y+1],[x+5,y+11],2,1.6,col.dark,col.metal);
    }
    return pixels;
}
const animations={};
const expected={};
const demands={...guyCoreClips};
for(const [id,[startup,active,recovery]] of Object.entries(guyMoves))demands[id]=[3,0,false,[startup,active,recovery]];
for(const [key,[count,duration,loop,durations]] of Object.entries(demands)){
    const frames=[];
    for(let i=0;i<count;i++){
        const pixels=frame(key,i,count),position=rawRows.length;
        rawRows.push(pixels);
        if(individual)await writeFile(path.join(individual,key+'-'+(i+1)+'.png'),png(...cell,pixels));
        frames.push({image:'assets/guy/atlas.png',crop:[position%columns*cell[0],Math.floor(position/columns)*cell[1],...cell],
            anchor,ticks:durations?.[i]??duration});
    }
    animations[key]={frames,...(loop?{loop}:{})};
    expected[key]={frames:count,placeholder:true};
}
const width=columns*cell[0], height=Math.ceil(rawRows.length/columns)*cell[1],atlas=Buffer.alloc(width*height*4);
for(const [i,rgba] of rawRows.entries())for(let row=0;row<cell[1];row++){
    const target=((Math.floor(i/columns)*cell[1]+row)*width+i%columns*cell[0])*4;
    rgba.copy(atlas,target,row*cell[0]*4,(row+1)*cell[0]*4);
}
await writeFile(new URL('atlas.png',output),png(width,height,atlas));
const bolt=Buffer.alloc(40*16*4);
for(let y=6;y<=9;y++)for(let x=2;x<38-(y===6||y===9?3:0);x++){
    const color=x<27?[247,183,102,255]:[232,252,245,255];
    Buffer.from(color).copy(bolt,(y*40+x)*4);
}
await writeFile(new URL('bolt.png',output),png(40,16,bolt));
if(individual)await writeFile(path.join(individual,'crossbow-bolt.png'),png(40,16,bolt));

const moves={};
const box=(x,y,w,h)=>({x:Math.round(x*scale),y:Math.round(y*scale),w:Math.round(w*scale),h:Math.round(h*scale)});
for(const [id,[startup,active,recovery,kind,reach,[top,height]]] of Object.entries(guyMoves)){
    const air=id.startsWith('air-'),low=id.startsWith('crouch-'),light=id.endsWith('lp')||id.endsWith('lk');
    const routes=kind==='upper'?['jump']:id.endsWith('lp')?['lk','hp','hk','special']:
        id.endsWith('lk')?['hp','hk','special']:['special'];
    moves[id]={startup,active,recovery,damage:light?53:83,
        push:air?1.2:light?1.8:3.2,stun:kind==='upper'?31:air?21:18,block:9,stop:light?4:6,
        level:kind==='grab'?'throw':low&&kind!=='upper'?'low':air?'overhead':'mid',
        box:box(kind==='upper'?7:kind==='grab'?8:15,top,Math.max(1,reach-15),Math.max(1,height)),
        ...(kind==='upper'?{launch:13,followJump:12}:{}),
        ...(kind==='grab'?{knockdown:true}:{}),...(air?{airDrift:true}:{}),
        cancelRules:routes.map(to=>({to,on:'hit'})),
    };
}
Object.assign(moves.special,{damage:100,stop:5,push:5,projectile:{speed:15,life:75,
    offsetX:70,offsetY:-90,box:{x:-20,y:-3,w:40,h:6},visual:{frames:[{image:'assets/guy/bolt.png',anchor:[20,8],ticks:1}]}}});
const guy={id:'guy',name:'Guy',color:'#ef6757',life:1100,meter:100,scale:1,push:25,
    refinedCombat:true,smoothSprites:true,commandBuffer:16,jumpBuffer:18,
    speed:6.2,acceleration:3.2,friction:3.5,jump:12.4,gravity:.65,
    hurt:box(-17,-92,34,92),hurtboxes:[{...box(-13,-94,27,30),group:'head'},{...box(-16,-70,32,35),group:'body'},{...box(-23,-36,46,36),group:'legs'}],
    animations,moves,defense:{airGuard:true},animationRequirements:expected,
    mobility:{airAcceleration:2.45,turnAcceleration:6.5,landingDuration:0,abilities:{
        dash:{posture:'ground',direction:'forward',state:'dash',vx:13,duration:6,cooldown:10},
        backdash:{posture:'ground',direction:'back',state:'backdash',vx:11,duration:8,cooldown:14},
    }},
    commands:[
        {buttons:['dash'],direction:'4',posture:'ground',action:'backdash',priority:10},
        {buttons:[],trigger:'direction',motion:['6','5','6'],direction:'6',window:10,action:'dash',priority:12},
        {buttons:[],trigger:'direction',motion:['4','5','4'],direction:'4',window:10,action:'backdash',priority:12},
    ],
};
for(const [key,clip] of Object.entries(animations)){
    if(key==='knockdown')for(const frame of clip.frames)frame.hurtboxes=[box(-48,-27,85,27)];
    else if(['crouch','block-low'].includes(key)||key.startsWith('crouch-'))for(const frame of clip.frames)
        frame.hurtboxes=[box(-15,-83,32,50),box(-23,-36,46,36)];
    const attack=guyMoves[key];
    if(attack&&moves[key].projectile===undefined){
        const pose=guyGeometry(key,1,3);
        const regions=[];
        if(pose.bladeTip){
            const [hx,hy]=pose.hand,[tx,ty]=pose.bladeTip;
            for(let segment=0;segment<3;segment++){
                const first=segment/3,last=(segment+1)/3;
                const x1=hx+(tx-hx)*first,x2=hx+(tx-hx)*last;
                const y1=hy+(ty-hy)*first,y2=hy+(ty-hy)*last;
                regions.push(box(Math.min(x1,x2)-4,Math.min(y1,y2)-5,Math.abs(x2-x1)+8,Math.abs(y2-y1)+10));
            }
        }else{
            const [x,y]=pose.kickPoint??pose.hand;
            regions.push(box(x-13,y-10,27,13));
        }
        clip.frames[1].hitboxes=regions;
    }
}
project.characters=[...project.characters.filter(character=>character.id!=='guy'),guy];
project.defaultFighters=['guy','guy'];
project.defaultTrainingStage='guy-dojo';
project.stages=[...(project.stages??[]).filter(stage=>stage.id!=='guy-dojo'),{
    id:'guy-dojo',name:'Guy Training Yard',width:1340,ground:430,spawn:[610,718],
    palette:['#374050','#65717c','#4a525e','#343846'],
    camera:{smoothing:.25,zoomSmoothing:.20,minZoom:.72,maxZoom:1.31,neutralDistance:590,
        verticalTracking:.42,verticalLimit:84,shake:.30},
}];
await writeFile(projectFile,JSON.stringify(project)+'\n');
console.log('Built '+rawRows.length+' transparent Guy cels on '+width+'×'+height+' atlas.');
