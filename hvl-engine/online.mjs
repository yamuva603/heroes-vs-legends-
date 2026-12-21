// Online versus: a direct browser-to-browser link (WebRTC data channel) and
// the connect screen. No game server: the host makes an invite code, the
// friend pastes it and gets a reply code, the host pastes that back, and the
// two browsers talk directly from then on. Public STUN servers only help each
// side find its own address; no game traffic goes through them.
//
// Once linked, both sides check they run the same game and the host measures
// the round trip (for the input delay); then onConnected hands the link to the
// app, which opens the usual character and stage select (menu.mjs online())
// and runs the match in lockstep (core/lockstep.mjs). Messages are small JSON:
//   hello {print}  ping/pong {at}  sel {k,...} (menu)  in {f,i}  sum {f,s}  bye
import {delayForRoundTrip,fightFingerprint} from './core/lockstep.mjs';

const ICE_SERVERS=[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'}];
const CODE_PREFIX='MM1-';

// ---- Codes ------------------------------------------------------------
// A connection offer or answer, compressed and made safe to paste anywhere.
async function encodeCode(value){
    const bytes=new TextEncoder().encode(JSON.stringify(value));
    const packed=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
    let text='';for(const byte of packed)text+=String.fromCharCode(byte);
    return CODE_PREFIX+btoa(text).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
async function decodeCode(code,kind){
    const clean=String(code??'').replace(/\s+/g,'');
    if(!clean.startsWith(CODE_PREFIX))throw Error('That isn\'t a Myths & Mayhem code.');
    const text=atob(clean.slice(CODE_PREFIX.length).replace(/-/g,'+').replace(/_/g,'/'));
    const bytes=Uint8Array.from(text,char=>char.charCodeAt(0));
    const value=JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text());
    if(value?.t!==kind||typeof value.sdp!=='string')throw Error(kind==='offer'?'That\'s a reply code. Paste the host\'s invite code here.':'That\'s an invite code. Paste your friend\'s reply code here.');
    return value.sdp;
}
// Waits until the browser has found its addresses, so one code holds them all.
function gathered(peer){
    return new Promise(resolve=>{
        if(peer.iceGatheringState==='complete'){resolve();return;}
        const timer=setTimeout(resolve,4000);
        peer.addEventListener('icegatheringstatechange',()=>{if(peer.iceGatheringState==='complete'){clearTimeout(timer);resolve();}});
    });
}

// ---- Link -------------------------------------------------------------
// Wraps the data channel: send() objects, `on` handlers by message type,
// onClose once when either side leaves or the connection drops.
function createLink(peer,channel){
    const link={on:{},onClose:null,closed:false,
        send(message){if(!link.closed&&channel.readyState==='open')channel.send(JSON.stringify(message));},
        close(){if(link.closed)return;link.send({t:'bye'});finish();},
    };
    function finish(){
        if(link.closed)return;link.closed=true;
        try{channel.close();}catch{}try{peer.close();}catch{}
        link.onClose?.();
    }
    channel.onmessage=event=>{
        let message;try{message=JSON.parse(event.data);}catch{return;}
        if(message?.t==='bye'){finish();return;}
        link.on[message?.t]?.(message);
    };
    channel.onclose=finish;
    peer.addEventListener('connectionstatechange',()=>{if(['failed','closed'].includes(peer.connectionState))finish();});
    return link;
}
const opened=(channel,ms=20000)=>new Promise((resolve,reject)=>{
    if(channel.readyState==='open'){resolve();return;}
    const timer=setTimeout(()=>reject(Error('timeout')),ms);
    channel.addEventListener('open',()=>{clearTimeout(timer);resolve();},{once:true});
});

export async function hostOffer(){
    const peer=new RTCPeerConnection({iceServers:ICE_SERVERS});
    const channel=peer.createDataChannel('game',{ordered:true});
    await peer.setLocalDescription(await peer.createOffer());
    await gathered(peer);
    return {
        code:await encodeCode({t:'offer',sdp:peer.localDescription.sdp}),
        async accept(reply){
            await peer.setRemoteDescription({type:'answer',sdp:await decodeCode(reply,'answer')});
            await opened(channel);
            return createLink(peer,channel);
        },
        cancel(){try{peer.close();}catch{}},
    };
}
export async function joinOffer(invite){
    const sdp=await decodeCode(invite,'offer');
    const peer=new RTCPeerConnection({iceServers:ICE_SERVERS});
    const channel=new Promise(resolve=>{peer.ondatachannel=event=>resolve(event.channel);});
    await peer.setRemoteDescription({type:'offer',sdp});
    await peer.setLocalDescription(await peer.createAnswer());
    await gathered(peer);
    return {
        code:await encodeCode({t:'answer',sdp:peer.localDescription.sdp}),
        async connected(){const live=await channel;await opened(live);return createLink(peer,live);},
        cancel(){try{peer.close();}catch{}},
    };
}

// ---- Connect screen -----------------------------------------------------
export function createOnlineLobby({root,project,onConnected,onLeave}){
    const el=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
    const button=(label,onclick,className='')=>{const node=el('button','menu-item online-button '+className);node.append(el('b','',label));node.onclick=onclick;return node;};
    let link=null,pending=null,side=0,step='start',message='',messageKind='',rtts=[];
    // What was typed or made survives a repaint.
    const typed={invite:'',reply:''};

    function show(){root.hidden=false;paint();}
    function hide(){root.hidden=true;root.replaceChildren();}
    // Closes the link and the screen; `quiet` when the app is already leaving.
    function leave(quiet=false){
        pending?.cancel?.();pending=null;
        const was=link;link=null;
        if(was){was.onClose=null;was.close();}
        hide();if(quiet!==true)onLeave?.();
    }
    function status(text,kind=''){
        message=text;messageKind=kind;
        const node=root.querySelector('.online-status');
        if(node){node.textContent=text;node.className='online-status '+kind;}
    }
    function codeBox(value,{readOnly=false,placeholder='',key=null}={}){
        const box=el('textarea','online-code');box.value=value??'';box.readOnly=readOnly;box.placeholder=placeholder;box.spellcheck=false;box.rows=4;
        if(readOnly)box.onfocus=()=>box.select();
        if(key)box.oninput=()=>{typed[key]=box.value;};
        return box;
    }
    async function copy(text,node){
        try{await navigator.clipboard.writeText(text);node.querySelector('b').textContent='Copied!';}
        catch{node.querySelector('b').textContent='Select it and copy';}
    }

    function paint(){
        const screen=el('div','menu-screen online-screen');
        const head=el('div','menu-head');head.append(el('span','menu-mode','ONLINE VERSUS'),el('h2','menu-prompt',
            step==='start'?'Fight a friend on another computer':step==='host'?'Host a match':step==='join'?'Join a match':'Connected'));
        const panel=el('div','online-panel');
        screen.append(head,panel);
        if(step==='start'){
            panel.append(el('p','online-text','One of you hosts and sends an invite code; the other joins with it and sends a reply code back. Swap the codes over any chat app.'),
                button('Host a match',startHost,'online-go'),button('Join a match',startJoin),button('Back',()=>leave(),'online-back'));
        }else if(step==='host'){
            panel.append(el('p','online-step','1 · Send this invite code to your friend'));
            const invite=codeBox(pending?.code,{readOnly:true,placeholder:'Making your code…'});
            const copyInvite=button('Copy invite code',()=>copy(invite.value,copyInvite));copyInvite.disabled=!pending;
            panel.append(invite,copyInvite,el('p','online-step','2 · Paste the reply code they send back'));
            const reply=codeBox(typed.reply,{placeholder:'Paste the reply code here',key:'reply'});
            const connect=button('Connect',()=>hostConnect(reply.value),'online-go');connect.disabled=!pending;
            panel.append(reply,connect,button('Cancel',cancel,'online-back'));
        }else if(step==='join'){
            panel.append(el('p','online-step','1 · Paste the host\'s invite code'));
            const invite=codeBox(typed.invite,{placeholder:'Paste the invite code here',key:'invite'});
            panel.append(invite,button('Make my reply code',()=>joinWith(invite.value),'online-go'));
            if(pending?.code){
                const reply=codeBox(pending.code,{readOnly:true});
                const copyReply=button('Copy reply code',()=>copy(reply.value,copyReply));
                panel.append(el('p','online-step','2 · Send this reply code back to the host'),reply,copyReply,
                    el('p','online-text','Character select opens as soon as the host connects.'));
            }
            panel.append(button('Cancel',cancel,'online-back'));
        }else if(step==='mismatch'){
            panel.append(el('p','online-text online-warn','You\'re connected, but your games don\'t match: one of you has a different version or Studio edits. Both reload the game page, then connect again.'),
                button('Back',()=>{leave(true);step='start';show();},'online-back'));
        }
        const line=el('p','online-status '+messageKind,message);
        panel.append(line);
        root.replaceChildren(screen);
    }

    function cancel(){pending?.cancel?.();pending=null;step='start';status('');paint();}
    async function startHost(){
        step='host';pending=null;typed.reply='';paint();status('Making your invite code…');
        try{const made=await hostOffer();if(step!=='host'){made.cancel();return;}pending=made;status('');paint();}
        catch(error){status('Could not make a code: '+error.message,'bad');}
    }
    function startJoin(){step='join';pending=null;typed.invite='';status('');paint();}
    async function hostConnect(reply){
        if(!pending)return;
        status('Connecting…');
        try{attach(await pending.accept(reply),0);}
        catch(error){status(error.message==='timeout'?'Could not connect. Check both codes; on some networks a direct link is not possible.':error.message,'bad');}
    }
    async function joinWith(invite){
        typed.invite=invite;
        status('Making your reply code…');
        try{
            pending?.cancel?.();
            const waiting=await joinOffer(invite);pending=waiting;status('Waiting for the host to connect…');paint();
            const live=await waiting.connected();
            if(pending===waiting)attach(live,1);
        }catch(error){status(error.message==='timeout'?'The host did not connect in time. Ask for a new invite code.':error.message,'bad');}
    }
    function attach(live,mySide){
        pending=null;link=live;side=mySide;rtts=[];
        const print=fightFingerprint(project());
        link.on.ping=message=>link.send({t:'pong',at:message.at});
        link.on.pong=message=>{rtts.push(performance.now()-message.at);};
        link.on.hello=message=>{
            if(message.print!==print){step='mismatch';status('');show();return;}
            status('');hide();
            onConnected({link,side});
        };
        link.onClose=()=>{const here=!root.hidden;link=null;step='start';onLeave?.('closed',here);if(here){show();status('Your friend left.','bad');}};
        link.send({t:'hello',print});
        if(side===0)measure();
        status('Connected. Checking your games match…','good');
    }
    // Five pings, a little apart; the median sets the input delay.
    function measure(){
        rtts=[];
        for(let i=0;i<5;i++)setTimeout(()=>link?.send({t:'ping',at:performance.now()}),i*120);
    }
    // Esc steps back: out of a code step to the start, out of the start to the title.
    window.addEventListener('keydown',event=>{
        if(root.hidden||event.code!=='Escape'||event.target?.matches?.('textarea,input'))return;
        event.preventDefault();event.stopImmediatePropagation();
        if(step==='host'||step==='join')cancel();else leave();
    },true);

    return {
        open(){step='start';message='';messageKind='';show();},
        // The friend has gone (or the link failed): back to the start with a note.
        dropped(text){leave(true);step='start';show();status(text,'bad');},
        // The input delay for the next match, from the latest round trips.
        delay(){const sorted=[...rtts].sort((a,b)=>a-b);if(link&&side===0)measure();return delayForRoundTrip(sorted.length?sorted[sorted.length>>1]:100);},
        leave,
        get link(){return link;},
        get isOpen(){return !root.hidden;},
    };
}
