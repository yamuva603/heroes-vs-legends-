// Isolated heavy slash study. Exports art for review only. Does not modify the game.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {paint} from './paint.mjs';
import {W,png,chunk} from './pixels.mjs';
const out=process.argv[2],guides=JSON.parse(readFileSync(new URL('./guides.json',import.meta.url)));
const guard=[0,-81,7,-112,14,-133,-15,-117,-14,-88,15,-85,-36, 21,-114,34,-90,35,-117];
// Hips, chest, head, sword shoulder/elbow/hand, blade angle, then the off arm.
// Three drawings before impact (8 ticks), 4 ticks on target, 10 to recover.
const poses=[
    guard,
    [-7,-76,-6,-108,-1,-128,-23,-108,-31,-84,-6,-92,-66,10,-113,23,-91,33,-112],
    [-12,-72,-15,-105,-8,-125,-30,-110,-54,-127,-35,-148,-141,2,-108,24,-95,39,-115],
    [-8,-76,-9,-109,0,-128,-21,-114,-33,-142,-6,-165,-172,7,-110,29,-96,42,-114],
    [3,-78,9,-110,18,-130,-1,-114,-1,-143,23,-160,-104,20,-110,36,-92,24,-80],
    [13,-70,24,-101,32,-121,9,-103,29,-117,52,-136,-51,30,-100,6,-86,-13,-93],
    [17,-68,28,-99,39,-119,14,-100,39,-86,66,-94,-17,28,-99,2,-83,-25,-94],
    [19,-65,32,-95,44,-114,16,-98,37,-78,63,-73,19,24,-98,-2,-85,-30,-95],
    [16,-64,32,-92,46,-108,14,-97,19,-74,45,-67,42,22,-97,-4,-83,-27,-92],
    [9,-68,23,-99,34,-116,1,-102,-3,-76,25,-69,23,23,-103,14,-82,-11,-88],
    [3,-73,13,-105,23,-125,-8,-110,-9,-82,21,-77,4,24,-106,32,-85,40,-106],
    [-1,-78,7,-109,15,-130,-15,-114,-17,-87,13,-82,-21,21,-111,36,-90,35,-115],
    guard
];
const ticks=[17,2,2,2,1,1,4,1,2,2,2,3,14];
const arcs={5:[-1.65,-.88],6:[-1.57,-.21],7:[-.69,.42],8:[.08,.86]};
const tiles=poses.map((v,i)=>{
    const j=Object.fromEntries(guides.points.map((name,n)=>{
        const [x,y]=guides.plans.idle.drawings[0].guide[n];return [name,[x-220,y-280]];
    }));
    const pair=n=>v.slice(n,n+2);
    j.Hips=pair(0);j.Spine2=pair(2);j.Head=pair(4);
    j.Neck=[v[4]-4,v[5]+9];
    const drive=Math.max(0,v[0]/19);
    j.LeftUpLeg=[v[0]+4,v[1]+5];j.RightUpLeg=[v[0]-4,v[1]+5];
    j.LeftLeg=[28+17*drive,-46+5*drive];j.LeftFoot=[30+9*drive,-11];
    j.RightLeg=[-18+6*drive,-44+6*drive];j.RightFoot=[-34,-11];
    const swordStudy={main:[pair(6),pair(8),pair(10)],angle:v[12]*Math.PI/180,
        off:[pair(13),pair(15),pair(17)],arc:arcs[i]};
    return paint(j,{state:'hp',phase:i===6?'contact':'study',weight:drive,frame:i,swordStudy});
});
const width=272,height=250,scale=2;
function sheet(indices,cols=indices.length){
    const rows=Math.ceil(indices.length/cols),stride=cols*width*scale;
    const buf=Buffer.alloc(stride*rows*height*scale*4);
    indices.forEach((idx,n)=>{
        const tile=tiles[idx];
        for(let y=0;y<height;y++)for(let x=0;x<width;x++){
            const offset=4*((y+43)*W+x+92);
            const color=tile[offset+3]?tile.readUInt32BE(offset):y===237?0x817385ff:0x373344ff;
            for(let dy=0;dy<scale;dy++)for(let dx=0;dx<scale;dx++)
                buf.writeUInt32BE(color,4*(((Math.floor(n/cols)*height+y)*scale+dy)*stride+(n%cols*width+x)*scale+dx));
        }
    });
    return png(buf,stride,rows*height*scale);
}
writeFileSync(join(out,'Sword-study.png'),sheet([0,3,6,8],2));
const first=sheet([0]),parts=[first.subarray(0,33)];
const word=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b;};
parts.push(chunk('acTL',word(tiles.length),word(0)));
let seq=0;
for(const [i,duration] of ticks.entries()){
    const img=sheet([i]),data=img.subarray(41,41+img.readUInt32BE(33));
    parts.push(chunk('fcTL',word(seq++),img.subarray(16,24),word(0),word(0),Buffer.from([0,duration,0,30,0,0])));
    parts.push(i===0?chunk('IDAT',data):chunk('fdAT',word(seq++),data));
}
writeFileSync(join(out,'Sword-study-motion.png'),Buffer.concat([...parts,chunk('IEND')]));
