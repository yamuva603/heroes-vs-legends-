// Retro+ Stable: the colour finish over the fight scene, before the HUD.
//
// Fighter lighting is already painted into the scene. Grade matching colours
// equally on both sides of a silhouette. Ground deepens under feet, shadows lean blue and
// highlights amber, and everything lands on one 22-step palette. It runs at
// the arena's native 960x540, so nothing is rescaled and nothing shimmers.
//
// The formula comes from design/roster-showcase/look.mjs, which does it pixel
// by pixel on the CPU for review. Here the graphics card does it. Drawing only.

const VERTEX='attribute vec2 p;varying vec2 at;void main(){at=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
// Rows kept under the silhouettes for the strip of ground at the feet.
const FEET=16;
export const LOOK={steps:21,contrast:1.04,saturation:.98,feet:.34};
const FRAGMENT=`precision highp float;varying vec2 at;
uniform sampler2D scene,mask;uniform float high,floorRow;
void main(){
    vec3 p=floor(texture2D(scene,at).rgb*255.+.5);
    float body=texture2D(mask,vec2(at.x,at.y*high/(high+${FEET}.))).a;
    float row=at.y*high-floorRow;
    float foot=row>0.&&row<${FEET}.?texture2D(mask,vec2(at.x,(high+row)/(high+${FEET}.))).a*(1.-body):0.;
    float v=(54.*p.r+183.*p.g+19.*p.b)/256.;
    float shade=max(0.,1.-v/120.),sun=max(0.,(v-120.)/135.);
    float value=((v-100.)*${LOOK.contrast}+100.)*(1.-${LOOK.feet}*foot);
    vec3 q=value+(p-v)*${LOOK.saturation}+vec3(shade*7.+sun*8.,shade*8.+sun*3.,shade*19.-sun*6.);
    gl_FragColor=vec4(floor(clamp(q,0.,255.)*${LOOK.steps}./255.+.5)/${LOOK.steps}.,1.);
}`;

// The same colour, worked out in plain numbers (tests and tools).
export function gradePixel([r,g,b],body=0,foot=0){
    const v=(54*r+183*g+19*b)/256,shade=Math.max(0,1-v/120),sun=Math.max(0,(v-120)/135);
    const value=((v-100)*LOOK.contrast+100)*(1-LOOK.feet*foot*(1-body)),sat=LOOK.saturation,step=255/LOOK.steps;
    return [[r,shade*7+sun*8],[g,shade*8+sun*3],[b,shade*19-sun*6]]
        .map(([p,tone])=>Math.round(Math.round(Math.max(0,Math.min(255,value+(p-v)*sat+tone))/step)*step));
}

export function createLook(doc=globalThis.document){
    let gl=null,screen=null,textures=null,places=null,mask=null,m=null,floorRow=0,W=0,H=0,ready=false;
    function build(){
        const compile=(type,code)=>{const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);return s;};
        const program=gl.createProgram();
        gl.attachShader(program,compile(gl.VERTEX_SHADER,VERTEX));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,FRAGMENT));
        gl.linkProgram(program);
        if(!gl.getProgramParameter(program,gl.LINK_STATUS))return false;
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
        const p=gl.getAttribLocation(program,'p');gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0);
        textures=['scene','mask'].map((name,unit)=>{
            const texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,texture);
            for(const [key,value] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])
                gl.texParameteri(gl.TEXTURE_2D,key,value);
            gl.uniform1i(gl.getUniformLocation(program,name),unit);
            return texture;
        });
        places={high:gl.getUniformLocation(program,'high'),floorRow:gl.getUniformLocation(program,'floorRow')};
        return true;
    }
    function open(w,h){
        if(!doc||screen&&W===w&&H===h)return;
        W=w;H=h;
        mask??=doc.createElement('canvas');mask.width=w;mask.height=h+FEET;m=mask.getContext('2d');
        if(screen){screen.width=w;screen.height=h;return;}
        screen=doc.createElement('canvas');screen.width=w;screen.height=h;
        // Without WebGL we still apply the shared stage light in finish().
        gl=screen.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,failIfMajorPerformanceCaveat:true});
        ready=!!gl&&build();
        screen.addEventListener('webglcontextlost',e=>{e.preventDefault();ready=false;});
        screen.addEventListener('webglcontextrestored',()=>{ready=build();});
    }
    let light;
    return {
        get ready(){return ready;},
        // Once the scenery is down and before the fighters.
        begin(c,{W:w,H:h,floor,stage,horizon,screenX,zoom}){
            light=stage?.ambience;
            open(w,h);
            if(!doc)return;
            // Cold air across the far bank. The spectators are already drawn
            // here, but no fighter or assist has been composited yet.
            if(stage?.backdrop?.painter==='frozen-lake'&&screenX){
                c.save();c.setTransform(1,0,0,1,0,0);
                const fog=c.createLinearGradient(0,horizon-218*zoom,0,horizon+4);
                fog.addColorStop(0,'#537bab00');fog.addColorStop(.45,'#587dae30');
                fog.addColorStop(.83,'#84a9d155');fog.addColorStop(1,'#ceeaff00');
                c.fillStyle=fog;c.fillRect(0,0,w,h);
                const bleed=stage.backdrop.bleed??0;
                const fire=screenX((stage.width+2*bleed)*.41-bleed);
                const glow=c.createRadialGradient(fire,horizon-56,0,fire,horizon-56,245*zoom);
                glow.addColorStop(0,'#ff864443');glow.addColorStop(1,'#ff924000');
                c.fillStyle=glow;c.fillRect(0,0,w,h);c.restore();
            }
            if(ready){m.setTransform(1,0,0,1,0,0);m.globalAlpha=1;m.clearRect(0,0,w,h+FEET);floorRow=Math.round(floor)-4;return;}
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
            gl.viewport(0,0,W,H);
            [c.canvas,mask].forEach((source,unit)=>{
                gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,textures[unit]);
                gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
            });
            gl.uniform1f(places.high,H);gl.uniform1f(places.floorRow,floorRow);
            gl.drawArrays(gl.TRIANGLES,0,3);
            c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='copy';c.filter='none';
            c.imageSmoothingEnabled=false;c.drawImage(screen,0,0);c.restore();
        },
    };
}
