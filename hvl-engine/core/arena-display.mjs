// Shows the 960x540 arena on screen at the display's real pixel size.
//
// The game keeps drawing into the arena canvas (tests read it and video
// capture streams it). Scaling that canvas with CSS either blurs it or, with
// pixelated scaling at a non-whole factor, doubles some pixel rows and drops
// others. Instead a visible canvas the size of the screen area receives each
// frame "sharp bilinear": a blocky whole-number enlargement first, then the
// page shrinks it smoothly by the small remainder, which costs nothing here.
// Pixels stay even and crisp at any window size.

export function presentArena(draw,arena,doc=globalThis.document){
    if(!doc||!arena?.parentNode)return draw;
    const view=doc.createElement('canvas');
    view.className='arena-view';
    view.width=arena.width;view.height=arena.height;
    view.setAttribute('role','img');
    view.setAttribute('aria-label',arena.getAttribute('aria-label')??'Fighting stage');
    view.style.imageRendering='auto';
    arena.after(view);
    arena.setAttribute('aria-hidden','true');
    arena.style.display='none';
    const viewContext=view.getContext('2d');

    function blit(){
        const cssWidth=view.clientWidth;
        if(!cssWidth)return;
        const ratio=globalThis.devicePixelRatio||1;
        const width=Math.round(cssWidth*ratio),height=Math.round(width*arena.height/arena.width);
        // Round up: shrinking a little keeps the HUD lettering sharper than
        // enlarging a little.
        const whole=width<arena.width?0:Math.ceil(width/arena.width);
        // Smaller than the arena: shrunk here, smoothly.
        const w=whole?arena.width*whole:width,h=whole?arena.height*whole:height;
        if(view.width!==w||view.height!==h){view.width=w;view.height=h;}
        viewContext.imageSmoothingEnabled=!whole;viewContext.imageSmoothingQuality='high';
        viewContext.drawImage(arena,0,0,w,h);
    }
    const present=(...args)=>{
        const result=draw(...args);
        blit();
        return result;
    };
    present.view=view;
    return present;
}
