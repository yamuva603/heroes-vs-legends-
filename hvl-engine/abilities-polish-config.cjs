// Vera Strike + Pulseforge Reactor ability polish: swing trails on kicks, sweeps and heavy strikes so the arc reads in play,
// and Reactor's Burst now shows its firing pose long enough to see (it was a single tick).
// Safe to re-run: guarded by abilityPolishVersion on each character. Usage: node abilities-polish-config.cjs [project.json]
const fs=require('node:fs');
const file=process.argv[2]??'project.json',p=JSON.parse(fs.readFileSync(file,'utf8'));
const get=id=>{const c=p.characters.find(x=>x.id===id);if(!c)throw Error(id+' missing');return c;};
const trails={
  'vera-strike':{hk:{arc:[[28,-75],[75,-118],[120,-100]],color:'#b26dff'},
                 hp:{arc:[[10,-100],[50,-132],[90,-108]],color:'#c888ff'},
                 'crouch-hk':{arc:[[-10,-8],[60,-36],[118,-6]],color:'#b26dff'}},
  'pulseforge-reactor':{hk:{arc:[[40,-84],[84,-128],[122,-100]],color:'#18cffe'},
                        'crouch-hk':{arc:[[20,-10],[88,-38],[136,-6]],color:'#18cffe'}}
};
let changed=0;
for(const [id,moves] of Object.entries(trails)){
  const c=get(id);if((c.abilityPolishVersion??0)>=1)continue;
  for(const [key,trail] of Object.entries(moves))c.moves[key].swingTrail=trail;
  if(id==='pulseforge-reactor'){
    const m=c.moves.special,dir='assets/pulseforge-reactor/';
    const F=(n,t)=>({image:dir+n+'.png',anchor:[144,236],ticks:t});
    c.animations.special.frames=[F('guard',8),F('burst',8),F('ready',m.startup+m.active+m.recovery-16)];   // release (tick 11) lands inside the burst pose
  }
  c.abilityPolishVersion=1;changed++;
}
if(changed){fs.writeFileSync(file,JSON.stringify(p)+'\n');console.log('Applied ability polish to '+changed+' fighter(s).');}else console.log('Ability polish already applied.');
