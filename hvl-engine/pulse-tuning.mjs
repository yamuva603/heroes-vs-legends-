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

export function pulsePanel(restart){
 let settings=[120,120,100]
const panel=document.createElement('details')
panel.id='pulseTune'
panel.innerHTML=`<summary>⚡ Pulseforge · Fast</summary>
<div>Changes restart the round.</div>
<label>Movement <output></output><input type=range min=85 max=135 value=120></label>
<label>Normal attacks <output></output><input type=range min=100 max=130 value=120 step=5></label>
<label>Size and reach <output></output><input type=range min=90 max=110 value=100></label>
<button id=pfStock>Original</button> <button id=pfFast>Fast</button> <button id=pfApply>Apply</button>
<div>Player 1 · A/D move, W jump, S crouch<br>U I O punches · H J K kicks<br>Y blast · B beam · Shift dash · G throw</div>`
const style=document.createElement('style')
style.textContent='#pulseTune{position:fixed;right:10px;bottom:8px;z-index:9999999;background:#0e1b2bf7;color:#e4f6ff;border:1px solid #367180;border-radius:10px;padding:10px 15px;font:14px/1.5 system-ui;text-align:left;max-height:92vh;overflow:auto}#pulseTune summary{cursor:pointer;color:#86faff;font-weight:700}#pulseTune label,#pulseTune input{display:block;width:100%;accent-color:#67faff}#pulseTune output{float:right}#pulseTune div{margin:9px 0;color:#b8c6dc;font-size:12px}#pulseTune button{display:inline-block;width:auto;padding:7px 11px;color:white;background:#185168;border-radius:6px;border:none;cursor:pointer}'
document.head.append(style);document.getElementById("game").append(panel)
const sliders=[...panel.querySelectorAll('input')]
function show(){sliders.forEach(el=>el.previousElementSibling.value=el.value+'%')}
sliders.forEach(el=>el.oninput=show)
function tune(values,title){

 settings=values
 sliders.forEach((el,i)=>el.value=values[i]);show()
 panel.querySelector('summary').textContent='⚡ Pulseforge · '+title
 panel.open=false
}
function change(values,title){tune(values,title);restart()}
panel.querySelector('#pfStock').onclick=()=>change([100,100,100],'Original')
panel.querySelector('#pfFast').onclick=()=>change([120,120,100],'Fast')
panel.querySelector('#pfApply').onclick=()=>change(sliders.map(el=>+el.value),'Custom')
panel.onkeydown=e=>e.stopPropagation()
tune([120,120,100],'Fast')

 return {
  setup(project){
   return {...project,characters:project.characters.map(c=>c.id==='pulseforge-reactor'?tunePulseforge(c,settings):c)}
  },
  show(ids){
   panel.hidden=!ids.includes('pulseforge-reactor')
   panel.open=false
  }
 }
}
