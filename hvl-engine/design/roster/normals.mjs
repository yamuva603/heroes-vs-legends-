// Register the original full-resolution transparent sheets. Each root is in
// source pixels. Never normalize a crouch or an airborne pose to standing height.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {validate} from '../../core/engine.mjs';
import {withMediumNormals} from '../../core/medium-normals.mjs';

const sheets={
    guy:[.525,359,664,[[225,330],[703,329],[1256,328],[235,633],[722,625],null,[225,986],[722,987]]],
    'pulseforge-reactor':[.49,359,662,[[242,326],[685,326],[1245,326],[244,621],[726,622],null,[239,986],[715,982]]],
    'vera-strike':[.49,366,658,[[225,330],[716,330],[1264,330],[234,626],[722,625],null,[235,990],[716,990]]],
    astrid:[.533,368,656,[[240,340],[706,340],[1277,340],[222,638],[707,642],null,[236,980],[711,984],[1270,1015]]],
    'synth-dual-saber':[.51,345,656,[[223,322],[701,322],[1255,322],[237,626],[712,626],null,[219,986],[714,982]],536],
    b:[.487,356,660,[[256,335],[724,335],null,[238,642],[707,641],[1243,641],[219,990],[729,996],[1247,995]]],
    red:[.477,360,660,[[270,340],[721,340],null,[242,642],[700,635],[1221,641],[220,993],[715,994],[1240,990]],478,1000],
    overload:[.51,361,668,[[224,325]]],
    'lion-blade':[.56,360,655,[[258,327],[775,325],null,[251,616],[709,620],[1240,612],[232,979],[743,983],[1278,982]]]
};

function register(fighter,id){
    const folder=id==='red'?'b':id;
    const anchor=fighter.animations.idle.frames[0].anchor;
    const art={};
    function add(key,file,crop,[x,y],scale){
        const k=scale/fighter.scale;
        art[key]={pose:'normal-'+key,image:'assets/'+folder+'/'+file+'.png',crop,anchor,
            offset:[anchor[0]+crop[0]-x,anchor[1]+crop[1]-y],scaleX:k,scaleY:k};
    }
    const [scale,a,b,roots,l=512,r=1024]=sheets[id];
    const rows=[0,a,b,1024],cols=[0,l,r,1536];
    const keys=['mp','mk',id==='astrid'?'lp':'load','crouch-mp','crouch-mk','crouch-lk','air-mp','air-mk',id==='astrid'?'air-lk':'air-lp'];
    roots.forEach((root,i)=>{
        if(!root)return;
        const col=i%3,row=Math.floor(i/3);
        add(keys[i],id==='guy'?'detail-normals':'normals',
            [cols[col],rows[row],cols[col+1]-cols[col],rows[row+1]-rows[row]],root,scale);
    });
    if(id==='overload'){
        add('mk','armed',[0,0,512,512],[213,460],.367);
        add('crouch-mp','armed',[512,0,484,512],[735,459],.367);
        add('crouch-mk','armed',[996,0,540,512],[1220,460],.367);
        add('air-mp','armed',[0,512,472,512],[230,978],.367);
        add('air-mk','armed',[472,512,526,512],[705,965],.367);
    }
    if(folder==='b'||folder==='lion-blade'){
        const x=id==='red'?512:id==='b'?0:1024;
        if(folder==='b')add('hp','close',[x,0,512,512],[x+277,455],.424);
        add('air-lk','close',[x,512,512,512],[x+257,985],folder==='b'?.424:.477);
    }
    return art;
}

export function registerNormals(project){
    for(const fighter of project.characters){
        const id=fighter.id==='arcane-katana-mage'?'b':fighter.id;
        if(!sheets[id])continue;
        fighter.normalArt=register(fighter,id);
        if(id==='b')for(const art of Object.values(register(fighter,'red')))
            fighter.alterForm.poses[art.pose]=art;
    }
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
    const path=new URL('../../project.json',import.meta.url);
    const project=JSON.parse(fs.readFileSync(path));
    registerNormals(project);
    validate(withMediumNormals(project));
    fs.writeFileSync(path,JSON.stringify(project)+'\n');
}
