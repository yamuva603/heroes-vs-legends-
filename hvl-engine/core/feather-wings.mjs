// The hinge is the centre of the sapphire in each cel. The first two
// numbers are crop origins, the last two are the hinge in atlas pixels.
const cells=[
    [0,0,380,164,485], [485,0,928,192,508], [993,0,1496,238,543],
    [0,512,409,895,490], [490,512,949,596,506], [996,512,1496,846,540],
];
const beat=[3,3,5,2,1,4,4,1,2,5];

// Shoulder coordinates are in the original body sheet, before cropping.
// Keeping them in source space also follows the hit-stop and squash poses.
export function wingLayers(wings,frame,age){
    const mount=wings?.mounts?.[frame?.pose];
    if(!mount||!frame.crop||!frame.offset||!frame.anchor)return [];
    const [sx,sy,pose]=mount;
    const x=(sx-frame.crop[0]+frame.offset[0]-frame.anchor[0])*frame.scaleX;
    const y=(sy-frame.crop[1]+frame.offset[1]-frame.anchor[1])*frame.scaleY;
    const time=Math.max(0,Math.floor(age));
    const ripple=Math.sin(time*Math.PI/30);
    const layer=(cell,size,angle,dx=0,dy=0,span=1)=>{
        const [u,v,hx,hy,w]=cells[cell];
        return {x:x+dx,y:y+dy,crop:[u,v,w,512],pivot:[hx-u,hy-v],
            angle:angle*Math.PI/180,scaleX:size*span,scaleY:size};
    };
    switch(pose){
    case 'jump':
    case 'soar':{
        // Keep both wings in phase as the jumping pose becomes a hover.
        // The forward lean during takeoff foreshortens the far wing.
        const phase=Math.floor(time/3)%beat.length;
        const cel=beat[phase],lift=5*Math.cos(time*Math.PI/15);
        return pose==='jump'
            ?[layer(cel,.335,lift-6,25,-4,-.60),layer(cel,.37,lift+4)]
            :[layer(cel,.39,lift-6,24,-4,-.78),layer(cel,.44,lift)];
    }
    case 'rise':return [layer(3,.35,-4,23,-3,-.74),layer(3,.42,4)];
    case 'dive':return [layer(5,.31,28,16,-2),layer(5,.39,11)];
    case 'rush':return [layer(5,.33,9,16,-4),layer(2,.36,1)];
    case 'strike':return [layer(2,.33,13,16,-5),layer(1,.36,8)];
    case 'low':return [layer(5,.26,2,18,-3),layer(1,.32,20)];
    case 'fall':return [layer(5,.28,9,15,0),layer(2,.32,-5)];
    case 'down':return [layer(2,.23,6,0,0)];
    default:
        return [layer(1,.30,13+ripple*2,14,-7),layer(0,.365,5+ripple*3)];
    }
}

export function drawWings(ctx,wings,frame,age,cache){
    const image=cache(wings.image);
    if(!image)return;
    for(const wing of wingLayers(wings,frame,age)){
        const [u,v,w,h]=wing.crop;
        ctx.save();
        ctx.translate(wing.x,wing.y);
        ctx.rotate(wing.angle);
        ctx.scale(wing.scaleX,wing.scaleY);
        ctx.drawImage(image,u,v,w,h,-wing.pivot[0],-wing.pivot[1],w,h);
        ctx.restore();
    }
}
