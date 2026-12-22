// One private, view-only stream. Capture only the arena canvas, never the
// rest of the page, a microphone, a camera or another player's inputs.
import {hostRoom,joinRoom,cleanRoomCode,makeRoomCode} from './relay.mjs';
import {hostOffer,joinOffer} from './peer.mjs';

let broadcast=null;
export function stopSharing(){broadcast?.close();}

function overlay(title){
    const dialog=document.createElement('dialog');
    dialog.style.cssText='background:#101b31;color:white;border:2px solid #70dfff;border-radius:12px;padding:22px;width:min(90vw,760px);text-align:center;max-height:90vh;overflow:auto';
    const add=(tag,text)=>{
        const el=document.createElement(tag);
        if(text)el.textContent=text;
        dialog.append(el);
        return el;
    };
    add('h2',title);
    const status=add('p');
    status.setAttribute('role','status');
    const button=(label,action)=>{
        const el=add('button',label);el.onclick=action;el.style.margin='8px';
        return el;
    };
    document.body.append(dialog);
    dialog.showModal();
    const controller=new AbortController();
    const session={dialog,add,button,status,controller,
        close(){
            if(controller.signal.aborted)return;
            controller.abort();
            session.room?.close();session.peer?.cancel();
            session.track?.stop();session.stop?.remove();
            if(session.live){session.live.onClose=null;session.live.close();}
            dialog.close();dialog.remove();
            if(broadcast===session)broadcast=null;
        },
        keep(key,value){
            if(controller.signal.aborted){value.close?.();value.cancel?.();return false;}
            session[key]=value;return true;
        },
    };
    dialog.oncancel=event=>{event.preventDefault();session.close();};
    return session;
}

export async function shareMatch(canvas){
    stopSharing();
    const s=broadcast=overlay('Share match');
    s.button('Stop sharing',s.close);
    s.status.textContent='Preparing a spectator code…';
    const fail=()=>{
        if(s.controller.signal.aborted)return;
        s.close();
        const note=overlay('Could not share this match');
        note.button('Close',note.close);
    };
    try{
        const [track]=canvas.captureStream(24).getVideoTracks();
        if(!track)throw Error('Capture unavailable');
        s.track=track;
        const offer=await hostOffer(track);
        if(!s.keep('peer',offer))return;
        const code=makeRoomCode();
        const room=await hostRoom(offer.code,async reply=>{
            try{
                const link=await offer.accept(reply);
                if(!s.keep('live',link))return;
                s.room?.close();
                link.onClose=s.close;
                s.dialog.close();
                const stop=s.stop=document.createElement('button');
                stop.style.cssText='position:fixed;bottom:8px;right:8px;z-index:9999;background:#781934;color:white;padding:8px';
                stop.textContent='Live · Stop sharing';
                stop.onclick=s.close;
                document.body.append(stop);
            }catch{fail();}
        },'watch-'+code);
        if(!s.keep('room',room))return;
        s.status.textContent='One viewer can enter this code under Online → Watch match. Only game video is shared. Give the code to a trusted friend.';
        const label=s.add('strong',code);
        label.style.cssText='display:block;font-size:36px;letter-spacing:.2em;user-select:text';
    }catch{fail();}
}

export function watchMatch(){
    const s=overlay('Watch match');
    s.status.textContent='Enter the spectator code from your friend’s pause menu.';
    const input=s.add('input');
    input.placeholder='ABCDE';input.maxLength=7;input.autocomplete='off';
    input.setAttribute('aria-label','Spectator code');
    const video=s.add('video');
    video.style.cssText='display:none;width:100%;max-height:62vh';
    video.muted=true;video.autoplay=true;video.playsInline=true;
    async function join(){
        const code=cleanRoomCode(input.value);
        if(!code){s.status.textContent='Check the five-character code.';return;}
        if(connect.disabled)return;
        connect.disabled=true;
        s.status.textContent='Connecting…';
        try{
            const room=await joinRoom('watch-'+code,async invite=>{
                const reply=await joinOffer(invite,track=>{video.srcObject=new MediaStream([track]);});
                if(!s.keep('peer',reply))throw Error('cancelled');
                return reply.code;
            },15000,'',s.controller.signal);
            if(!s.keep('room',room))return;
            const link=await s.peer.connected();
            if(!s.keep('live',link))return;
            room.close();link.onClose=s.close;
            input.remove();connect.remove();video.style.display='block';
            s.status.textContent='Live · View only';
        }catch{
            s.room?.close();s.peer?.cancel();connect.disabled=false;
            s.status.textContent='Unable to connect. Ask the host for a fresh spectator code.';
        }
    }
    const connect=s.button('Watch',join);
    s.button('Leave',s.close);
    input.onkeydown=e=>{if(e.key==='Enter')join();};
    input.focus();
}
