import {retimeClip} from './core/medium-normals.mjs'

// Apply tuning before deriving medium normals. Studio and saved projects keep the original data.
export function tunePulseforge(original,values=[120,120,100]){
 const [speed,tempo,size]=values.map(n=>n/100)
 const v=structuredClone(original)
 v.speed*=speed;v.acceleration*=speed;v.mobility.turnAcceleration*=speed
 for(const k of ['dash','backdash','air-boost'])v.mobility.abilities[k].vx*=speed
 v.scale*=size;v.push*=size
 const rect=b=>{if(b)for(const key of ['x','y','w','h'])if(typeof b[key]==='number')b[key]*=size}
 rect(v.hurt)
 for(const [key,m] of Object.entries(v.moves)){
  if(/^(air-|crouch-)?(lp|lk|hp|hk)$/.test(key)&&tempo!==1){
   const before={...m}
   m.startup=Math.max(2,Math.round(m.startup/tempo))
   m.recovery=Math.round(m.recovery/tempo)
   v.animations[key]=retimeClip(v.animations[key],before,m)
  }
  if(m.box&&key!=='pulse-beam')rect(m.box)
  if(m.projectile){m.projectile.offsetX*=size;m.projectile.offsetY*=size}
 }
 for(const [key,clip] of Object.entries(v.animations))for(const f of clip.frames){
  if(['walk','back-walk'].includes(key))f.ticks=Math.max(1,Math.round(f.ticks/speed))
  rect(f.hurtbox);f.hurtboxes?.forEach(rect);f.hitboxes?.forEach(rect)
 }

 return v
}

// Pulseforge plays in Fast tuning (20% quicker movement and normals) in every match.
export const PULSE_FAST=[120,120,100];
export function withPulseTuning(project,values=PULSE_FAST){
 return {...project,characters:project.characters.map(c=>c.id==='pulseforge-reactor'?tunePulseforge(c,values):c)}
}
