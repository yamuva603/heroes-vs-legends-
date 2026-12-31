import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CITY_HEIGHTS} from '../core/heights-city.mjs';
import {paintedBackdrop} from '../core/stage-painters.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const ids=['tokyo-station','night-rooftop','underground-arena','sunset-ruins'];
const stageOf=id=>[project.stage,...project.stages].find(stage=>stage.id===id);
const page=typeof document==='undefined'?{skip:'needs a browser canvas'}:{};
async function pictureOf(id){
    const stage=stageOf(id),art=paintedBackdrop(stage);
    if(art)return art.canvas;
    const image=new Image();image.src=new URL('../'+stage.backdrop.image,import.meta.url).href;await image.decode();return image;
}
const canvas=(width,height)=>Object.assign(document.createElement('canvas'),{width,height});
const done=new Map();
async function heights(id){
    if(!done.has(id)){
        const picture=await pictureOf(id),w=picture.naturalWidth??picture.width,rows=picture.naturalHeight??picture.height,h=Math.round(320*rows/540);
        const roof=canvas(w,h);CITY_HEIGHTS[id].paint(roof.getContext('2d'),w,h,picture);
        done.set(id,{picture,w,h,rows,roof});
    }
    return done.get(id);
}
// One frame of the moving parts, at the top of a super jump.
async function moving(id,tick,centre=780,top=342){
    const {w,rows}=await heights(id),out=canvas(960,540),c=out.getContext('2d'),k=1816*1.3/w,ky=540*1.3/rows;
    const view={state:{tick},stage:stageOf(id),W:960,H:540,k,w,h:rows,at:(x,y)=>[480-(centre+128)*1.3+x*k,top+y*ky]};
    c.globalAlpha=1;c.setTransform(1,0,0,1,0,0);
    CITY_HEIGHTS[id].animate?.(c,view);CITY_HEIGHTS[id].front?.(c,view);
    return {c,data:c.getImageData(0,0,960,540).data};
}
const differs=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3])n++;return n;};

test('every built stage has heights of its own',()=>{
    assert.deepEqual(Object.keys(CITY_HEIGHTS).sort(),[...ids].sort());
    for(const id of ids){assert.equal(typeof CITY_HEIGHTS[id].paint,'function',id);assert(CITY_HEIGHTS[id].animate||CITY_HEIGHTS[id].front,id+' moves');}
});

for(const id of ids){
    test(id+' heights fill the whole canvas and are more than one flat colour',page,async()=>{
        const {roof,w,h}=await heights(id),d=roof.getContext('2d').getImageData(0,0,w,h).data;
        let holes=0;const colours=new Set();
        for(let i=0;i<d.length;i+=4){if(d[i+3]!==255)holes++;if(i%64===0)colours.add(d[i]>>4<<8|d[i+1]>>4<<4|d[i+2]>>4);}
        assert.equal(holes,0);assert(colours.size>25,colours.size+' colours');
    });

    test(id+' heights meet the picture without a step in colour',page,async()=>{
        const {roof,picture,w,h}=await heights(id),top=canvas(w,1),x=top.getContext('2d');x.drawImage(picture,0,0);
        const a=roof.getContext('2d').getImageData(0,h-1,w,1).data,b=x.getImageData(0,0,w,1).data;
        // Compared in short runs, as the eye does: single dithered pixels differ by a step.
        let worst=0,at=0;
        for(let from=0;from+24<=w;from+=24)for(let ch=0;ch<3;ch++){
            let sum=0;for(let i=from;i<from+24;i++)sum+=a[i*4+ch]-b[i*4+ch];
            if(Math.abs(sum/24)>worst){worst=Math.abs(sum/24);at=from;}
        }
        assert(worst<=9,worst.toFixed(1)+' apart at '+at);
    });

    test(id+' moves by the match clock alone and leaves the canvas as it was',page,async()=>{
        await moving(id,400);
        const first=await moving(id,400),later=await moving(id,460),again=await moving(id,400);
        assert.equal(differs(first.data,again.data),0,'the same tick draws the same frame');
        assert(differs(first.data,later.data)>4000,'something large has moved a second later');
        const {c}=again,m=c.getTransform();
        assert.deepEqual([c.globalAlpha,c.globalCompositeOperation,c.shadowBlur,m.a,m.b,m.e,m.f],[1,'source-over',0,1,0,0,0]);
    });
}

test('what stands over the picture is out of sight from the floor',page,async()=>{
    for(const id of ids.filter(id=>CITY_HEIGHTS[id].front))for(const centre of [241,780,1319]){
        // A still fight: the camera is down and the life bars cover the top 100 rows.
        const {c}=await moving(id,400,centre,428-504*540*1.3/600),d=c.getImageData(0,100,960,440).data;
        let shown=0;for(let i=3;i<d.length;i+=4)if(d[i])shown++;
        assert.equal(shown,0,id+' at '+centre);
    }
});
