// Arcade cel: the finish over the fight scene, before the HUD.
//
// Everything in the arena lands on one grid of PIXEL x PIXEL blocks, so maps,
// fighters and effects are all made of the same size of pixel. On that grid
//   - fighters are painted the way arcade fighters were: a few flat tones per
//     colour instead of smooth shading, strong colour, and one dark outline
//   - scenery keeps more tones but less colour, so it sits behind them
// Whoever draws new art gets this for free; it reads the finished frame.
// The graphics card does it in three small steps. Drawing only.

const VERTEX='attribute vec2 p;uniform float turn;varying vec2 at;void main(){at=vec2(p.x*.5+.5,p.y*turn*.5+.5);gl_Position=vec4(p,0.,1.);}';
export const PIXEL=2;
// Rows kept under the silhouettes for the strip of ground at the feet.
const FEET=16;
export const LOOK={steps:31,contrast:1.05,saturation:.9,feet:.34,
    tones:6,flat:.7,vivid:1.14,body:1.28,ink:.2,line:.35,edge:.22};
const f=v=>Number(v).toFixed(4);
// Each block takes the average of its pixels; on a fighter it leans to the
// darkest one, which keeps drawn lines from washing out.
const GRID=`precision highp float;varying vec2 at;
uniform sampler2D scene,mask;uniform vec2 size;uniform float high;
void main(){
    vec2 from=floor(at*size/${f(PIXEL)})*${f(PIXEL)};vec3 sum=vec3(0.),dark=vec3(1.);float low=9.;
    // The silhouettes are kept at one pixel per block.
    vec2 mid=(from+${f(PIXEL/2)})/size;float body=texture2D(mask,vec2(mid.x,mid.y*high/(high+${FEET}.))).a;
    for(int y=0;y<${PIXEL};y++)for(int x=0;x<${PIXEL};x++){
        vec2 p=(from+vec2(float(x),float(y))+.5)/size;
        vec3 q=texture2D(scene,p).rgb;float v=dot(q,vec3(.211,.715,.074));
        sum+=q;if(v<low){low=v;dark=q;}
    }
    sum/=${f(PIXEL*PIXEL)};
    gl_FragColor=vec4(mix(sum,dark,body>.5?${f(LOOK.line)}:0.),body);
}`;
const CEL=`precision highp float;varying vec2 at;
uniform sampler2D grid,mask;uniform vec2 size,blocks;uniform float high,floorRow;
vec4 s[9];
vec4 quad(vec4 a,vec4 b,vec4 c,vec4 d,float me){
    vec4 w=vec4(1.,step(abs(b.a-me),.5),step(abs(c.a-me),.5),step(abs(d.a-me),.5));
    float n=w.x+w.y+w.z+w.w;vec3 m=(a.rgb+b.rgb*w.y+c.rgb*w.z+d.rgb*w.w)/n;
    vec3 k=vec3(.211,.715,.074);vec4 v=vec4(dot(a.rgb,k),dot(b.rgb,k),dot(c.rgb,k),dot(d.rgb,k))-dot(m,k);
    return vec4(m,dot(v*v,w)/n+(4.-n)*.002);
}
void main(){
    for(int y=0;y<3;y++)for(int x=0;x<3;x++){
        vec4 q=texture2D(grid,at+vec2(float(x)-1.,float(y)-1.)/blocks);q.a=step(.5,q.a);
        if(y==0){if(x==0)s[0]=q;else if(x==1)s[1]=q;else s[2]=q;}
        else if(y==1){if(x==0)s[3]=q;else if(x==1)s[4]=q;else s[5]=q;}
        else{if(x==0)s[6]=q;else if(x==1)s[7]=q;else s[8]=q;}
    }
    float body=s[4].a;
    // The flattest of the four corners round this block: shading settles into
    // clean shapes and edges stay sharp.
    vec4 best=quad(s[4],s[0],s[1],s[3],body),other=quad(s[4],s[2],s[1],s[5],body);
    if(other.a<best.a)best=other;other=quad(s[4],s[6],s[7],s[3],body);
    if(other.a<best.a)best=other;other=quad(s[4],s[8],s[7],s[5],body);
    if(other.a<best.a)best=other;
    float y=at.y*high,row=y-floorRow;
    float foot=row>0.&&row<${FEET}.?texture2D(mask,vec2(at.x,(high+row)/(high+${FEET}.))).a*(1.-body):0.;
    // Eyes, straps and folds: a block darker than its surroundings is a drawn line.
    vec3 k=vec3(.211,.715,.074);float drawn=body>.5?smoothstep(.03,.1,dot(best.rgb-s[4].rgb,k)):.4;
    vec3 p=mix(best.rgb,s[4].rgb,drawn)*255.;
    float v=max(1.,(54.*p.r+183.*p.g+19.*p.b)/256.),value;vec3 q;
    if(body>.5){
        float t=sqrt(min(1.,v*${f(LOOK.body)}/255.)),n=t*${f(LOOK.tones)},b=(floor(n)+smoothstep(${f(LOOK.edge)},${f(1-LOOK.edge)},fract(n)))/${f(LOOK.tones)};
        value=mix(t*t,b*b,${f(LOOK.flat)})*255.;
        q=value+(p*value/v-value)*${f(LOOK.vivid)};
    }else{
        value=((v-100.)*${f(LOOK.contrast)}+100.)*(1.-${f(LOOK.feet)}*foot);
        q=value+(p-v)*${f(LOOK.saturation)};
        // The line round a fighter.
        vec4 near=s[1].a>.5?s[1]:s[3].a>.5?s[3]:s[5].a>.5?s[5]:s[7];
        if(near.a>.5)q=near.rgb*255.*${f(LOOK.ink)};
    }
    float shade=max(0.,1.-v/120.),sun=max(0.,(v-120.)/135.);
    q+=vec3(shade*7.+sun*8.,shade*8.+sun*3.,shade*19.-sun*6.);
    gl_FragColor=vec4(floor(clamp(q,0.,255.)*${LOOK.steps}./255.+.5)/${LOOK.steps}.,1.);
}`;
const SHOW=`precision highp float;varying vec2 at;uniform sampler2D cel;void main(){gl_FragColor=vec4(texture2D(cel,at).rgb,1.);}`;

// The same colour, worked out in plain numbers (tests and tools): what one
// flat patch of scenery, or of a fighter, becomes.
export function gradePixel([r,g,b],body=0,foot=0){
    const v=Math.max(1,(54*r+183*g+19*b)/256),shade=Math.max(0,1-v/120),sun=Math.max(0,(v-120)/135),step=255/LOOK.steps;
    let of;
    if(body>.5){
        const t=Math.sqrt(Math.min(1,v*LOOK.body/255)),n=t*LOOK.tones,u=Math.max(0,Math.min(1,(n%1-LOOK.edge)/(1-2*LOOK.edge))),flat=(Math.floor(n)+u*u*(3-2*u))/LOOK.tones;
        const value=(t*t*(1-LOOK.flat)+flat*flat*LOOK.flat)*255;
        of=p=>value+(p*value/v-value)*LOOK.vivid;
    }else{
        const value=((v-100)*LOOK.contrast+100)*(1-LOOK.feet*foot);
        of=p=>value+(p-v)*LOOK.saturation;
    }
    return [[r,shade*7+sun*8],[g,shade*8+sun*3],[b,shade*19-sun*6]]
        .map(([p,tone])=>Math.round(Math.round(Math.max(0,Math.min(255,of(p)+tone))/step)*step));
}

export function createLook(doc=globalThis.document){
    let gl=null,screen=null,textures=null,steps=null,targets=null,mask=null,m=null,floorRow=0,W=0,H=0,ready=false;
    function build(){
        const compile=(type,code)=>{const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);return s;};
        gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
        const blank=()=>{
            const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
            for(const [key,value] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])
                gl.texParameteri(gl.TEXTURE_2D,key,value);
            return texture;
        };
        steps=[GRID,CEL,SHOW].map(code=>{
            const program=gl.createProgram();
            gl.attachShader(program,compile(gl.VERTEX_SHADER,VERTEX));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,code));
            gl.bindAttribLocation(program,0,'p');gl.linkProgram(program);
            if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;
            gl.useProgram(program);
            const place=Object.fromEntries(['size','blocks','high','floorRow','turn'].map(name=>[name,gl.getUniformLocation(program,name)]));
            // Units: 0 the frame, 1 the silhouettes, 2 the blocks, 3 the finished cel.
            ['scene','mask','grid','cel'].forEach((name,unit)=>{const at=gl.getUniformLocation(program,name);if(at)gl.uniform1i(at,unit);});
            return {program,place};
        });
        if(steps.includes(null))return false;
        gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
        gl.activeTexture(gl.TEXTURE0);
        textures=[blank(),blank()];
        targets=[0,1].map(()=>({texture:blank(),frame:gl.createFramebuffer()}));
        return resize();
    }
    function resize(){
        const w=Math.ceil(W/PIXEL),h=Math.ceil(H/PIXEL);
        targets.forEach(({texture,frame},i)=>{
            gl.activeTexture(gl.TEXTURE2+i);gl.bindTexture(gl.TEXTURE_2D,texture);
            gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
            gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
            gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
        });
        const whole=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        return whole;
    }
    function open(w,h){
        if(!doc||screen&&W===w&&H===h)return;
        W=w;H=h;
        mask??=doc.createElement('canvas');mask.width=Math.ceil(w/PIXEL);mask.height=Math.ceil((h+FEET)/PIXEL);m=mask.getContext('2d');
        if(screen){screen.width=Math.ceil(w/PIXEL);screen.height=Math.ceil(h/PIXEL);if(ready)ready=resize();return;}
        // One pixel per block: it is enlarged as it is laid back on the arena.
        screen=doc.createElement('canvas');screen.width=Math.ceil(w/PIXEL);screen.height=Math.ceil(h/PIXEL);
        // Without WebGL we still apply the shared stage light in finish().
        gl=screen.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,failIfMajorPerformanceCaveat:true});
        ready=!!gl&&build();
        screen.addEventListener('webglcontextlost',e=>{e.preventDefault();ready=false;});
        screen.addEventListener('webglcontextrestored',()=>{ready=build();});
    }
    let light;
    return {
        get ready(){return ready;},
        // Cold air over the trees, behind the people, so they stay solid.
        air(c,{W:w,H:h,horizon,zoom}){
            c.save();c.setTransform(1,0,0,1,0,0);
            const fog=c.createLinearGradient(0,horizon-218*zoom,0,horizon+4);
            fog.addColorStop(0,'#537bab00');fog.addColorStop(.45,'#587dae38');
            fog.addColorStop(.83,'#84a9d178');fog.addColorStop(1,'#ceeaff00');
            c.fillStyle=fog;c.fillRect(0,0,w,h);c.restore();
        },
        // Once the scenery is down and before the fighters.
        begin(c,{W:w,H:h,floor,stage,horizon,screenX,zoom}){
            light=stage?.ambience;
            open(w,h);
            if(!doc)return;
            // Firelight on the far bank and the people in front of it.
            if(stage?.backdrop?.painter==='frozen-lake'&&screenX){
                c.save();c.setTransform(1,0,0,1,0,0);
                const bleed=stage.backdrop.bleed??0;
                const fire=screenX((stage.width+2*bleed)*.41-bleed);
                const glow=c.createRadialGradient(fire,horizon-56,0,fire,horizon-56,245*zoom);
                glow.addColorStop(0,'#ff864430');glow.addColorStop(1,'#ff924000');
                c.fillStyle=glow;c.fillRect(0,0,w,h);c.restore();
            }
            if(ready){m.setTransform(1/PIXEL,0,0,1/PIXEL,0,0);m.globalAlpha=1;m.clearRect(0,0,w,h+FEET);floorRow=Math.round(floor)-4;return;}
        },
        // A posed fighter, and the strip of their soles at ground level.
        body(canvas,{x,y,w,h},alpha=1){
            if(!ready)return;
            m.save();m.globalAlpha=alpha;m.beginPath();m.rect(0,0,W,H);m.clip();m.drawImage(canvas,x,y,w,h,x,y,w,h);m.restore();
        },
        feet(strip,zoom){
            if(!ready)return;
            m.save();m.beginPath();m.rect(0,H,W,FEET);m.clip();
            for(const dx of [-4,0,4])m.drawImage(strip,dx*zoom,H+4-2*zoom,W,7*zoom);
            m.restore();
        },
        finish(c){
            // One wash of skylight across scenery, spectators and fighters,
            // including on systems where the palette shader is unavailable.
            if(doc&&light?.key&&light?.shadow){
                c.save();c.setTransform(1,0,0,1,0,0);
                const sky=c.createLinearGradient(0,0,0,H);
                sky.addColorStop(0,light.key);sky.addColorStop(.7,light.tint??light.shadow);
                sky.addColorStop(1,light.bounce??light.key);
                c.globalCompositeOperation='soft-light';c.globalAlpha=.24;
                c.fillStyle=sky;c.fillRect(0,0,W,H);c.restore();
            }
            if(!ready)return;
            [c.canvas,mask].forEach((source,unit)=>{
                gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,textures[unit]);
                gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
            });
            const bw=Math.ceil(W/PIXEL),bh=Math.ceil(H/PIXEL);
            // Textures hold the picture top row first; only the last step,
            // onto the visible canvas, is turned the right way up.
            steps.forEach(({program,place},i)=>{
                const last=i===steps.length-1;
                gl.bindFramebuffer(gl.FRAMEBUFFER,last?null:targets[i].frame);
                gl.viewport(0,0,bw,bh);
                gl.useProgram(program);
                gl.uniform2f(place.size,W,H);gl.uniform2f(place.blocks,bw,bh);
                gl.uniform1f(place.high,H);gl.uniform1f(place.floorRow,floorRow);gl.uniform1f(place.turn,last?-1:1);
                gl.drawArrays(gl.TRIANGLES,0,3);
            });
            c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='copy';c.filter='none';
            c.imageSmoothingEnabled=false;c.drawImage(screen,0,0,bw*PIXEL,bh*PIXEL);c.restore();
        },
    };
}
