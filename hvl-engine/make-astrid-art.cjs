const fs=require('node:fs');
const dir='work/hvl-guy-polish/assets/astrid';
fs.mkdirSync(dir,{recursive:true});
const poses={ready:1,walk:1,crouch:1,jump:1,guard:1,hover:1,recoil:1,down:1,rise:1,pommel:1,thrust:1,knee:1,wide:1,'low-jab':1,'low-kick':1,uppercut:1,'low-sweep':1,'air-jab':1,'air-heavy':1,'air-knee':1,'air-kick':1,grab:1,bolt:1,'wing-lance':1};
function svg(kind){
  const crouch=['crouch','low-jab','low-kick','low-sweep'].includes(kind), air=['jump','hover','air-jab','air-heavy','air-knee','air-kick','wing-lance'].includes(kind);
  const attack=['thrust','wide','uppercut','low-sweep','air-heavy','wing-lance','bolt'].includes(kind), lean=['thrust','wing-lance','air-heavy'].includes(kind);
  const y=crouch?151:air?112:133, armX=lean?210:attack?190:170;
  const spear=attack?`<path d="M${armX} ${y-18} L${lean?282:267} ${y-78}" stroke="#d9ecff" stroke-width="6"/><path d="M${lean?282:267} ${y-78} l20 -5 -15 14" fill="#fff" stroke="#7bb7df" stroke-width="2"/>`:'';
  const wing=kind==='hover'?`<g fill="none" stroke-linecap="round"><path d="M112 101 Q50 42 24 107 Q67 91 105 128" stroke="#e8f8ff" stroke-width="12"/><path d="M165 101 Q229 42 255 107 Q211 91 172 128" stroke="#b9dcff" stroke-width="12"/><path d="M103 116 Q64 83 43 119 M174 116 Q213 83 235 119" stroke="#75b9ec" stroke-width="5"/></g>`:'';
  const bolt=kind==='bolt'?`<g><circle cx="250" cy="69" r="21" fill="#ecfbff" stroke="#8ad8ff" stroke-width="5"/><path d="M239 69h22M250 58v22" stroke="#fff" stroke-width="3"/></g>`:'';
  const sword=['pommel','grab','guard'].includes(kind)?`<path d="M114 ${y+14} L71 190" stroke="#1a2740" stroke-width="9"/><path d="M70 190 L45 205" stroke="#eaf5ff" stroke-width="5"/>`:'';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="288" height="256" viewBox="0 0 288 256"><g stroke-linecap="round" stroke-linejoin="round">
  <ellipse cx="143" cy="239" rx="66" ry="7" fill="#071020" opacity=".45"/>
  <path d="M112 ${y+28} L96 218 L76 229 M153 ${y+28} L177 218 L201 229" fill="none" stroke="#a9b8ca" stroke-width="22"/><path d="M96 218 L76 229 M177 218 L201 229" stroke="#23344f" stroke-width="13"/><path d="M76 229 l-12 4 M201 229 l14 4" stroke="#e3edf7" stroke-width="4"/>
  <path d="M112 ${y+13} Q138 ${y+31} 160 ${y+12} L178 181 Q143 202 94 181Z" fill="#172f61" stroke="#0a1730" stroke-width="5"/><path d="M120 ${y+22} L109 180 M151 ${y+22} L159 181" stroke="#d9a947" stroke-width="4"/><path d="M128 ${y+25} L138 195 L148 ${y+25}" fill="#274c91" stroke="#d9a947" stroke-width="3"/>
  <path d="M113 ${y-16} Q137 ${y-31} 160 ${y-13} L165 ${y+30} Q137 ${y+47} 108 ${y+27}Z" fill="#cbd8e6" stroke="#536b87" stroke-width="5"/><path d="M117 ${y-11} Q137 ${y+1} 158 ${y-10} M116 ${y+5} Q138 ${y+16} 160 ${y+5}" fill="none" stroke="#e3b74d" stroke-width="4"/><circle cx="138" cy="${y+12}" r="7" fill="#82d9ff" stroke="#fff" stroke-width="3"/>
  <path d="M110 ${y-12} Q88 ${y-30} 79 ${y-10} Q94 ${y+5} 111 ${y+2} M160 ${y-12} Q182 ${y-30} 193 ${y-9} Q178 ${y+6} 160 ${y+2}" fill="#dbe7f2" stroke="#6b819d" stroke-width="5"/><path d="M84 ${y-10} l-13 -10 M188 ${y-10} l14 -10" stroke="#eef7ff" stroke-width="4"/>
  <path d="M116 ${y-28} Q110 ${y-53} 127 ${y-69} Q148 ${y-79} 164 ${y-58} Q169 ${y-35} 157 ${y-16} Q135 ${y-4} 116 ${y-28}" fill="#f0c9b2" stroke="#715a66" stroke-width="4"/><path d="M123 ${y-62} Q139 ${y-78} 158 ${y-66}" fill="none" stroke="#f9fbff" stroke-width="12"/><path d="M118 ${y-54} Q91 ${y-61} 98 ${y-87} Q102 ${y-104} 117 ${y-112} M158 ${y-61} Q183 ${y-72} 176 ${y-101} Q172 ${y-112} 163 ${y-119}" fill="none" stroke="#eef6ff" stroke-width="8"/><path d="M121 ${y-43} l7 2 M148 ${y-43} l7 -2" stroke="#6da9d1" stroke-width="3"/><circle cx="130" cy="${y-42}" r="3" fill="#9be7ff" stroke="none"/><circle cx="151" cy="${y-42}" r="3" fill="#9be7ff" stroke="none"/><path d="M135 ${y-26} Q143 ${y-21} 150 ${y-27}" fill="none" stroke="#aa6574" stroke-width="2"/>
  <path d="M111 ${y-7} L82 ${y+15} L${armX} ${y-19} M160 ${y-7} L${armX+4} ${y-17}" fill="none" stroke="#d9e5f0" stroke-width="15"/><path d="M${armX-7} ${y-24} L${armX+11} ${y-14}" stroke="#e4b64e" stroke-width="6"/>${spear}${sword}${wing}${bolt}
  <path d="M122 ${y+26} Q98 ${y+75} 114 207 Q128 175 137 ${y+33} M151 ${y+25} Q167 ${y+71} 153 195" fill="#17366e" stroke="#0b1d43" stroke-width="4"/>
  </g></svg>`;
}
for(const n of Object.keys(poses))fs.writeFileSync(`${dir}/${n}.svg`,svg(n));
