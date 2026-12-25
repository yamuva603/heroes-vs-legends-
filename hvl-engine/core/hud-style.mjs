// The fight HUD's colours and lettering: the same palette and pixel font as
// the menus (:root in style.css), all flat fills.
export const UI={ink:'#14112b',night:'#231e44',dusk:'#3b3365',edge:'#6f6596',mist:'#bdb4d6',bone:'#f7eedd',
    gold:'#f5b84c',p1:'#5fd3e2',p2:'#f0605f',good:'#84d68c',
    rock:'#8f6a62',rockLit:'#c79a76',rockDark:'#5a4252',bolt:'#9a6bff'};
export const HUD_FONT='"Plains Pixel",system-ui,sans-serif';
// The font is ten pixels to the em, so sizes in tens keep its pixels whole.
// The outline is one of its pixels wide, with square corners.
export function hudText(c,text,x,y,{size=10,color=UI.bone,align='left',bold=true,outline=UI.ink}={}){
    c.font=(bold?'700 ':'400 ')+size+'px '+HUD_FONT;
    c.textAlign=align;c.lineJoin='miter';c.miterLimit=3;
    if(outline){c.lineWidth=Math.max(3,size/5);c.strokeStyle=outline;c.strokeText(text,x,y);}
    c.fillStyle=color;c.fillText(text,x,y);
}
