// Shows the 960x540 arena on screen at the display's real pixel size.
//
// The game keeps drawing into the arena canvas (tests read it and video
// capture streams it). Scaling that canvas with CSS either blurs it or, with
// pixelated scaling at a non-whole factor, doubles some pixel rows and drops
// others. Instead a visible canvas the size of the screen area receives each
// frame "sharp bilinear": a blocky whole-number enlargement first, then one
// smooth step for the small remainder. Pixels stay even and crisp at any
// window size.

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
    const step=doc.createElement('canvas');
    const viewContext=view.getContext('2d'),stepContext=step.getContext('2d');

    function blit(){
        const cssWidth=view.clientWidth;
        if(!cssWidth)return;
        const ratio=globalThis.devicePixelRatio||1;
        const width=Math.round(cssWidth*ratio),height=Math.round(width*arena.height/arena.width);
        if(view.width!==width||view.height!==height){view.width=width;view.height=height;}
        // Round up: shrinking a little keeps the HUD lettering sharper than
        // enlarging a little.
        const whole=width<arena.width?0:Math.ceil(width/arena.width);
        if(whole>=1&&width!==whole*arena.width){
            const sw=arena.width*whole,sh=arena.height*whole;
            if(step.width!==sw||step.height!==sh){step.width=sw;step.height=sh;}
            stepContext.imageSmoothingEnabled=false;
            stepContext.drawImage(arena,0,0,sw,sh);
            // Never more than halved, so the quick filter reads every pixel. The
            // better one built a whole set of smaller pictures every frame and
            // took longer than drawing the game.
            viewContext.imageSmoothingEnabled=true;viewContext.imageSmoothingQuality='low';
            viewContext.drawImage(step,0,0,width,height);
        }else{
            // Exactly a whole multiple: blocky. Smaller than the arena: smooth.
            viewContext.imageSmoothingEnabled=whole<1;viewContext.imageSmoothingQuality='high';
            viewContext.drawImage(arena,0,0,width,height);
        }
    }
    const present=(...args)=>{
        const result=draw(...args);
        blit();
        return result;
    };
    present.view=view;
    return present;
}
