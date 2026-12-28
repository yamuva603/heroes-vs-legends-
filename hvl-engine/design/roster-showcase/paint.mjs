import fs from 'node:fs';
import {png} from '../overload/pixels.mjs';
const save=(p,b,w,h)=>fs.writeFileSync(p,png(b,w,h));
const roster=JSON.parse(fs.readFileSync('project.json')).characters;
for(const id of [0,2,3,4,5,6,7,8]){
const dir='design/incoming/'+roster[id===8?5:id].id+(id===8?'/alter/':'/'),catalog={};
fs.mkdirSync(dir+'effects',{recursive:true});
const colors={0:['19454b','42b697','aaffcd'],2:['7125ac','df53fe','ffc8ff'],3:['be6e21','ffe469','ffffce'],4:['87011b','ff1935','ffc3be'],5:['4115b4','964aff','f5a4ff'],6:['ae0026','ff3026','ffaf37'],7:['9a4514','ffa427','fff2aa'],8:['70032c','ff1443','ff8b96']};
const ink=[0,0x160f25ff,...colors[id].map(c=>parseInt(c+'ff',16)),0xffffffff,0x6b6990ff,0xcbd5ffff,0xffbd30ff,0x983625ff];
const {sin,cos,round,abs,min,max,PI}=Math,tau=PI*2;
function sheet(id,w,h,count,ax,ay,draw){
const cols=Math.min(count,4),width=cols*w,height=Math.ceil(count/cols)*h;
let buf=Buffer.alloc(width*height*4),frames=[];
for(let i=0;i<count;i++){
let ox=(i%cols)*w,oy=Math.floor(i/cols)*h,a=tau*i/count;
let px=(x,y,k,r=0)=>{x=round(x)+ax;y=round(y)+ay;
for(let u=x-r;u<=x+r;u++)for(let v=y-r;v<=y+r;v++)if(u>=1&&v>=1&&u<w-1&&v<h-1)buf.writeUInt32BE(ink[k],4*((oy+v)*width+ox+u))};
function line(x,y,X,Y,c,r=0){let n=Math.ceil(Math.hypot(X-x,Y-y))||1;for(let j=0;j<=n;j++)px(x+(X-x)*j/n,y+(Y-y)*j/n,c,r)}
function arc(x,y,rx,ry,t,l,k,r=0){for(let j=0;j<=1;j+=.006)px(x+rx*cos(t+j*l),y+ry*sin(t+j*l),k,r)}
function oval(x,y,rx,ry,c){for(let j=-ry;j<=ry;j++){let q=rx*Math.sqrt(1-(j/ry)**2);line(x-q,y+j,x+q,y+j,c)}}
draw({px,line,arc,oval,i,a,t:i/(count-1)});
frames.push({image:dir+'effects/'+id+'.png',crop:[ox,oy,w,h],anchor:[ax,ay],ticks:1})}
save(dir+'effects/'+id+'.png',buf,width,height);catalog[id]=frames}

const shots={0:['quarrel','quarrel'],2:['orchid'],3:['spear','pinions'],4:['crescent','rotor'],5:['sigil','seal'],6:['cinder'],7:['claymore','claymore'],8:['sigil','seal']};
for(const name of new Set(shots[id]))sheet(name,204,100,8,98,50,({line,px,arc,oval,a,i})=>{
    for(let j=-1;j<=1;j++){
        let len=32+6*sin(a+j);
        for(let d=0;d<len;d++){
            let x=-d-(id===7?49:12),y=j*5+sin(a+d*.2+j)*2;
            if(d<len*.65||j)px(x,y,d>len*.5?2:3);
        }
    }
    if(name==='spear'||name==='quarrel'||name==='claymore'){
        const sword=id===7,L=sword?55:id===3?94:21,B=sword?-26:id===3?61:9,w=sword?8:id===3?6:3;
        line(-22,0,B,0,1,2);line(-22,0,B,0,8,1);line(-22,1,B,1,9);
        for(let j=-1;j<=1;j+=2){
            if(sword){line(-56,0,B,0,1,3);line(-55,0,B,0,9,1);line(B,0,B-4,12*j,1,2);line(B,0,B-4,12*j,8,1)}
            else for(let q=0;q<3;q++)line(-12-q*3,0,-17-q*3,4*j,id===3?8:4);
        }
        for(let x=B;x<=L;x++){
            let r=round(w*(1-Math.pow((x-B)/(L-B),sword?7:1.35)));
            line(x,-r,x,r,1);if(r>0)line(x,1-r,x,r-1,6);
            if(r>1)line(x,1-r,x,0,abs(x-B-i*(L-B)/8)<4?5:7);
            if(r>3)px(x,r-1,4);
        }
        oval(B,0,4,4,8);oval(B,0,2,2,2);px(B,-1,5);
    }else if(name==='rotor'){
        for(const u of [a,a+PI]){
            arc(0,0,28,28,u-.98,.98,2,2);
            for(let k=3;k>=0;k--)line(0,0,28*cos(u),28*sin(u),[5,4,3,2][k],k);
        }
        oval(0,0,6,6,1);oval(0,0,4,4,6);oval(0,0,2,2,3);
    }else if(name==='crescent'){
        for(let y=-31;y<=31;y++){
            let v=1-y*y/961,x=round(30*v-16),w=round(v*(17+3*sin(a+y/6)));
            line(x-w,y,x,y,2);line(x-w*.7,y,x,y,3);line(x-w*.27,y,x,y,5);
        }
    }else if(name==='pinions'){
        for(let j=-1;j<=1;j++){
            let y=j*10+sin(a+j)*2,x=24-abs(j)*12;
            for(let n=0;n<28;n++)line(x-n,y,x-n-9,y+sin(n*PI/28)*6, n%4?4:3);
            line(x-42,y+3,x,y,5);
        }
    }else if(name==='cinder'){
        for(let x=-31;x<18;x++){
            let k=(x+31)/49,h=(11+7*sin(a+x*.4)+6*cos(a-x*.23))*k+6;
            for(let j=0;j<h;j++)px(x-j*.45,11-j,j<h*.2?5:j<h*.5?4:j<h*.75?3:2);
        }
    }else{
        let count=id===2?6:name==='seal'?4:3;
        for(let j=0;j<count;j++){
            let u=a/count+j*tau/count,v=u+tau/count;
            if(id===2){
                for(let k=2;k<=16;k++)px(k*cos(u+k/15),k*sin(u+k/15)*.75,k<9?4:3,round(3*sin(k*PI/16)));
            }else{
                line(15*cos(u),15*sin(u),15*cos(v),15*sin(v),3,1);
                arc(0,0,17,17,u,.74,4);
            }
        }
        oval(0,0,7,6,2);oval(0,0,5,4,4);line(-10,0,10,0,5);line(0,-6,0,6,5);
    }
});
for(const kind of ['coil','return','ward','super','sweep','upper','rush','drop']){
    sheet('art-'+kind,216,200,8,108,100,({line,px,arc,a,t,i})=>{
        if(['coil','return','ward','super'].includes(kind)){
            let r=kind==='coil'?4+t*14:kind==='return'?9+21*t:kind==='ward'?47:45+42*t;
            let n=[4,0,6,8,3,3,5,6,3][id],aspect=kind==='ward'?.45:1;
            for(let j=0;j<n;j++){
                const u=j*tau/n+a*.35,l=tau/n*(kind==='return'?1-t:.78);
                arc(0,0,r*aspect,r,u,l,2,1);arc(0,0,r*aspect,r,u,l*.72,4);
                if(kind==='super'||kind==='ward'){
                    const point=(v,d)=>[cos(v)*d*aspect,sin(v)*d];
                    line(...point(u,r),...point(u+.18,r*1.12),3,1);
                    line(...point(u+.18,r*1.12),...point(u+l,r),5);
                }
            }
            return;
        }
        const count=id===4?2:id===2?3:1;
        for(let j=0;j<count;j++)for(let k=0;k<90;k++){
            const p=k/90,v=p*(1-t*.87),w=round(v*(id===7?6:id===2?2:4));
            const u=(p*.56+t)*1.8-1.48,r=69-j*12;
            let x=r*cos(u),y=r*sin(u);
            if(kind==='rush'){x=(p+t-1)*84;y=sin(p*6+a)*4+j*12}
            if(kind==='upper')y=-y;
            if(kind==='sweep')y*=.34;
            px(x,y,2,w);px(x+1,y,3,Math.floor(w*.65));if(w>1)px(x+2,y,5);
        }
    });
}
fs.writeFileSync(dir+'effects/atlas.json',JSON.stringify(Object.fromEntries(Object.entries(catalog).map(([k,v])=>[k,[...v[0].crop.slice(2),...v[0].anchor]])),null,2)+'\n');
}
