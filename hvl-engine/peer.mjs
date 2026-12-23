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
    if(!clean.startsWith(CODE_PREFIX))throw Error('That isn\'t a Fractured Plains code.');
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
        close(){if(link.closed)return;link.send({t:'bye'});finish('bye');},
    };
    function finish(reason='drop'){
        if(link.closed)return;link.closed=true;
        try{channel.close();}catch{}try{peer.close();}catch{}
        link.onClose?.(reason);
    }
    channel.onmessage=event=>{
        let message;try{message=JSON.parse(event.data);}catch{return;}
        if(message?.t==='bye'){finish('bye');return;}
        link.on[message?.t]?.(message);
    };
    channel.onclose=()=>finish();
    peer.addEventListener('connectionstatechange',()=>{if(['failed','closed'].includes(peer.connectionState))finish();});
    return link;
}
const opened=(channel,ms=20000)=>new Promise((resolve,reject)=>{
    if(channel.readyState==='open'){resolve();return;}
    const timer=setTimeout(()=>reject(Error('timeout')),ms);
    channel.addEventListener('open',()=>{clearTimeout(timer);resolve();},{once:true});
});

export async function hostOffer(video){
    const peer=new RTCPeerConnection({iceServers:ICE_SERVERS});
    if(video)peer.addTransceiver(video,{direction:'sendonly'});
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
export async function joinOffer(invite,onVideo){
    const sdp=await decodeCode(invite,'offer');
    const peer=new RTCPeerConnection({iceServers:ICE_SERVERS});
    if(onVideo)peer.ontrack=event=>{if(event.track.kind==='video')onVideo(event.track);};
    const channel=new Promise(resolve=>{peer.ondatachannel=event=>resolve(event.channel);});
    await peer.setRemoteDescription({type:'offer',sdp});
    await peer.setLocalDescription(await peer.createAnswer());
    await gathered(peer);
    return {
        code:await encodeCode({t:'answer',sdp:peer.localDescription.sdp}),
        async connected(){
            let timer;
            try{
                const live=await Promise.race([channel,new Promise((_,reject)=>{
                    timer=setTimeout(()=>reject(Error('timeout')),20000);
                })]);
                await opened(live);
                return createLink(peer,live);
            }finally{clearTimeout(timer);}
        },
        cancel(){try{peer.close();}catch{}},
    };
}
