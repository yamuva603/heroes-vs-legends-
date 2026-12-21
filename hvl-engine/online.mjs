// Online versus: a direct browser-to-browser link (WebRTC data channel) and
// the connect screen. No game server: the host gets a short room code, the
// friend types it in, and relay.mjs swaps the two browsers' connection details
// (invite and reply codes) through public brokers; from then on the two
// browsers talk directly. "Use long codes instead" swaps them by hand. Public STUN servers only help each
// side find its own address; no game traffic goes through them.
//
// Once linked, both sides check they run the same game and the host measures
// the round trip (for the input delay); then onConnected hands the link to the
// app, which opens the usual character and stage select (menu.mjs online())
// and runs the match in lockstep (core/lockstep.mjs). Messages are small JSON:
//   hello {print}  ping/pong {at}  sel {k,...} (menu)  in {f,i}  sum {f,s}  bye
import {delayForRoundTrip,fightFingerprint} from './core/lockstep.mjs';
import {hostRoom,joinRoom,cleanRoomCode} from './relay.mjs';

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
        close(){if(link.closed)return;link.send({t:'bye'});finish('bye');},
    };
    // reason: 'bye' when a player left on purpose, 'drop' when the connection failed.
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
// onWatcher(link): the host gained a spectator. onWatching({link}): this
// browser is now watching someone else's match.
export function createOnlineLobby({root,project,onConnected,onLeave,onWatcher=null,onWatching=null}){
    const el=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
    const button=(label,onclick,className='')=>{const node=el('button','menu-item online-button '+className);node.append(el('b','',label));node.onclick=onclick;return node;};
    let link=null,pending=null,room=null,lastRoom=null,side=0,step='start',message='',messageKind='',rtts=[];
    // What was typed or made survives a repaint.
    const typed={invite:'',reply:'',room:''};

    function show(){root.hidden=false;paint();}
    function hide(){root.hidden=true;root.replaceChildren();}
    // The host keeps the room open on the 'w' channel for up to four spectators.
    let watchHost=null;
    function stopWatchHost(){watchHost?.stop();watchHost=null;}
    function openWatchers(code){
        stopWatchHost();
        let stopped=false,made=null,hosted=null,count=0;
        const host={stop(){stopped=true;made?.cancel();hosted?.close();}};
        watchHost=host;
        async function next(){
            if(stopped||count>=4)return;
            try{
                made=await hostOffer();if(stopped){made.cancel();return;}
                const mine=made;
                hosted=await hostRoom(mine.code,async reply=>{
                    try{
                        const live=await mine.accept(reply);
                        if(stopped){live.close();return;}
                        count++;live.send({t:'hello',print:fightFingerprint(project())});
                        onWatcher?.(live);
                    }catch{}
                    hosted?.close();hosted=null;made=null;
                    next();
                },code,'w');
                if(stopped)hosted.close();
            }catch{}
        }
        next();
    }
    // Stops whatever connect attempt is under way.
    function stopPending(){pending?.cancel?.();pending=null;room?.close();room=null;}
    // Closes the link and the screen; `quiet` when the app is already leaving.
    function leave(quiet=false){
        stopPending();stopWatchHost();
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
    const longLink=()=>{const node=el('button','online-link','Trouble connecting? Use long codes instead');node.onclick=()=>{stopPending();step='long';status('');paint();};return node;};

    function paint(){
        const screen=el('div','menu-screen online-screen');
        const titles={start:'Fight a friend on another computer',host:'Host a match',join:'Join a match',long:'Connect with long codes','long-host':'Host with long codes','long-join':'Join with long codes',mismatch:'Connected',reconnect:'Connection lost',watch:'Watch a match',watching:'Watching'};
        const head=el('div','menu-head');head.append(el('span','menu-mode','ONLINE VERSUS'),el('h2','menu-prompt',titles[step]));
        const panel=el('div','online-panel');
        screen.append(head,panel);
        if(step==='start'){
            panel.append(el('p','online-text','One of you hosts and gets a room code. Send it to your friend; they join with it, and you\'re in.'),
                button('Host a match',()=>startHost(),'online-go'),button('Join a match',startJoin),button('Watch a match',()=>{stopPending();step='watch';status('');paint();}),button('Back',()=>leave(),'online-back'));
        }else if(step==='host'){
            panel.append(el('p','online-step','Your room code'));
            const code=el('div','online-room',room?.code??'·····');
            const copyCode=button('Copy room code',()=>copy(room.code,copyCode));copyCode.disabled=!room;
            const copyLink=button('Copy invite link',()=>copy(inviteLink(room.code),copyLink),'online-go');copyLink.disabled=!room;
            panel.append(code,copyLink,copyCode,el('p','online-text','Send your friend the link (it opens the game and joins) or the code. Character select opens as soon as they join.'),
                button('Cancel',cancel,'online-back'),longLink());
        }else if(step==='join'){
            panel.append(el('p','online-step','Type your friend\'s room code'));
            const input=el('input','online-room online-room-input');input.value=typed.room;input.maxLength=7;input.placeholder='ABCDE';input.spellcheck=false;input.autocomplete='off';
            input.oninput=()=>{typed.room=input.value.toUpperCase();input.value=typed.room;};
            input.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();joinRoomCode(input.value);}};
            panel.append(input,button('Join',()=>joinRoomCode(input.value),'online-go'),button('Cancel',cancel,'online-back'),longLink());
            requestAnimationFrame(()=>{if(document.activeElement!==input&&!pending)input.focus();});
        }else if(step==='long'){
            panel.append(el('p','online-text','If room codes won\'t connect, swap two longer codes by hand: the host sends an invite code, the friend sends a reply code back.'),
                button('Host with long codes',startLongHost,'online-go'),button('Join with long codes',startLongJoin),button('Back',cancel,'online-back'));
        }else if(step==='long-host'){
            panel.append(el('p','online-step','1 · Send this invite code to your friend'));
            const invite=codeBox(pending?.code,{readOnly:true,placeholder:'Making your code…'});
            const copyInvite=button('Copy invite code',()=>copy(invite.value,copyInvite));copyInvite.disabled=!pending;
            panel.append(invite,copyInvite,el('p','online-step','2 · Paste the reply code they send back'));
            const reply=codeBox(typed.reply,{placeholder:'Paste the reply code here',key:'reply'});
            const connect=button('Connect',()=>hostConnect(reply.value),'online-go');connect.disabled=!pending;
            panel.append(reply,connect,button('Cancel',cancel,'online-back'));
        }else if(step==='long-join'){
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
        }else if(step==='watching'){
            panel.append(el('p','online-text','The players are choosing their fighters. The next fight starts here as soon as they do.'),
                button('Stop watching',()=>leave(),'online-back'));
        }else if(step==='watch'){
            panel.append(el('p','online-step','Type the room code of the match to watch'));
            const input=el('input','online-room online-room-input');input.value=typed.room;input.maxLength=7;input.placeholder='ABCDE';input.spellcheck=false;input.autocomplete='off';
            input.oninput=()=>{typed.room=input.value.toUpperCase();input.value=typed.room;};
            input.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();watchRoomCode(input.value);}};
            panel.append(input,button('Watch',()=>watchRoomCode(input.value),'online-go'),button('Cancel',cancel,'online-back'),
                el('p','online-text','The host must be connected to their opponent already. You\'ll see every fight live until you leave.'));
            requestAnimationFrame(()=>{if(document.activeElement!==input&&!pending)input.focus();});
        }else if(step==='reconnect'){
            panel.append(el('p','online-text','The connection dropped. Reconnecting to room '+(lastRoom?.code??'')+'; once you\'re both back, character select opens again.'),
                button('Cancel',cancel,'online-back'));
        }else if(step==='mismatch'){
            panel.append(el('p','online-text online-warn','You\'re connected, but your games don\'t match: one of you has a different version or Studio edits. Both reload the game page, then connect again.'),
                button('Back',()=>{leave(true);step='start';show();},'online-back'));
        }
        const line=el('p','online-status '+messageKind,message);
        panel.append(line);
        root.replaceChildren(screen);
    }

    // The link dropped mid-session: the host re-hosts the same room and the
    // friend keeps knocking on it for about a minute and a half.
    function reconnect(){
        const was=lastRoom;stopPending();step='reconnect';message='';show();
        if(was.side===0)startHost(was.code);else joinRoomCode(was.code,6);
    }
    function cancel(){stopPending();step='start';status('');paint();}
    // Room codes: the host's invite waits on the brokers until a friend knocks.
    // `again` re-hosts the last room after a dropped connection.
    async function startHost(again=null){
        stopPending();step=again?'reconnect':'host';paint();
        const mine=step;
        status(again?'Waiting for your friend to come back…':'Making your room code…');
        let made=null,hosted=null;
        try{
            made=await hostOffer();if(step!==mine){made.cancel();return;}
            pending=made;
            hosted=await hostRoom(made.code,async reply=>{
                if(pending!==made)return;
                status('Your friend is joining…');
                try{const live=await made.accept(reply);if(pending!==made){live.close();return;}room?.close();room=null;attach(live,0,hosted.code);}
                catch(error){status(error.message==='timeout'?'Your friend found the room but the link failed. Try again, or use long codes.':error.message,'bad');}
            },again??undefined);
            if(pending!==made){hosted.close();return;}
            room=hosted;
            if(!again){status('Waiting for your friend…');paint();}
        }catch(error){if(pending===made||!made){stopPending();status(error.message,'bad');}}
    }
    function startJoin(){stopPending();step='join';status('');paint();}
    // `tries` > 1 keeps knocking (after a drop the host may take a moment to
    // re-host the room).
    async function joinRoomCode(text,tries=1){
        if(pending||room)return;
        const code=cleanRoomCode(text);
        if(!code){status('Room codes are 5 letters and numbers, like K7Q2M.','bad');return;}
        const mine=step;
        status(mine==='reconnect'?'Reconnecting…':'Looking for the room…');
        const attempt={cancel(){}};pending=attempt;
        let waiting=null;
        try{
            const joined=await joinRoom(code,async invite=>{
                waiting=await joinOffer(invite);
                if(pending!==attempt){waiting.cancel();throw Error('cancelled');}
                pending=waiting;status('Found it. Connecting…');
                return waiting.code;
            });
            if(pending!==waiting){joined.close();return;}
            room=joined;
            const live=await waiting.connected();
            if(pending!==waiting){live.close();return;}
            room?.close();room=null;attach(live,1,code);
        }catch(error){
            if(error.message==='cancelled'||(pending!==attempt&&pending!==waiting))return;
            stopPending();
            if(tries>1&&step===mine){joinRoomCode(code,tries-1);return;}
            if(mine==='reconnect'){step='start';paint();status('Could not reconnect. Host or join a new room.','bad');return;}
            status(error.message==='timeout'?'Found the room but could not connect. Try again, or use long codes.':error.message,'bad');
        }
    }
    // Spectators: knock on the room's 'w' channel, then watch.
    async function watchRoomCode(text){
        if(pending||room)return;
        const code=cleanRoomCode(text);
        if(!code){status('Room codes are 5 letters and numbers, like K7Q2M.','bad');return;}
        status('Looking for the match…');
        const attempt={cancel(){}};pending=attempt;
        let waiting=null;
        try{
            const joined=await joinRoom(code,async invite=>{
                waiting=await joinOffer(invite);
                if(pending!==attempt){waiting.cancel();throw Error('cancelled');}
                pending=waiting;status('Found it. Connecting…');
                return waiting.code;
            },15000,'w');
            if(pending!==waiting){joined.close();return;}
            room=joined;
            const live=await waiting.connected();
            if(pending!==waiting){live.close();return;}
            room?.close();room=null;attachWatch(live);
        }catch(error){
            if(error.message==='cancelled'||(pending!==attempt&&pending!==waiting))return;
            stopPending();
            status(error.message==='timeout'?'Found the match but could not connect. Try again.':'No match to watch with that code. Check it, and that both players are connected.','bad');
        }
    }
    function attachWatch(live){
        pending=null;link=live;side=2;lastRoom=null;
        const print=fightFingerprint(project());
        link.on.ping=message=>link.send({t:'pong',at:message.at});
        link.on.hello=message=>{
            if(message.print!==print){step='mismatch';status('');show();return;}
            status('');hide();
            onWatching?.({link});
        };
        link.onClose=()=>{
            const here=!root.hidden;link=null;step='start';onLeave?.('closed',here,'bye');
            if(here){show();status('The match you were watching ended.','bad');}
        };
        status('Connected. Checking your games match…','good');
    }
    function inviteLink(code){return location.origin+location.pathname+'#join='+code;}
    // Long codes, swapped by hand.
    async function startLongHost(){
        stopPending();step='long-host';typed.reply='';paint();status('Making your invite code…');
        try{const made=await hostOffer();if(step!=='long-host'){made.cancel();return;}pending=made;status('');paint();}
        catch(error){status('Could not make a code: '+error.message,'bad');}
    }
    function startLongJoin(){stopPending();step='long-join';typed.invite='';status('');paint();}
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
    // `code`: the room it came through, kept so a dropped link can reconnect.
    function attach(live,mySide,code=null){
        pending=null;link=live;side=mySide;rtts=[];lastRoom=code?{code,side:mySide}:null;
        const print=fightFingerprint(project());
        link.on.ping=message=>link.send({t:'pong',at:message.at});
        link.on.pong=message=>{rtts.push(performance.now()-message.at);};
        link.on.hello=message=>{
            if(message.print!==print){step='mismatch';status('');show();return;}
            status('');hide();
            onConnected({link,side});
        };
        link.onClose=reason=>{
            stopWatchHost();
            const here=!root.hidden;link=null;step='start';onLeave?.('closed',here,reason);
            if(here){if(reason!=='bye'&&lastRoom)reconnect();else{show();status('Your friend left.','bad');}}
        };
        link.send({t:'hello',print});
        if(side===0)measure();
        // The host lets spectators in through the same room.
        if(side===0&&code)openWatchers(code);
        status('Connected. Checking your games match…','good');
    }
    // Five pings, a little apart; the median sets the input delay.
    function measure(){
        rtts=[];
        for(let i=0;i<5;i++)setTimeout(()=>link?.send({t:'ping',at:performance.now()}),i*120);
    }
    // Esc steps back: out of any connect step to the start, out of the start to the title.
    window.addEventListener('keydown',event=>{
        if(root.hidden||event.code!=='Escape'||event.target?.matches?.('textarea'))return;
        event.preventDefault();event.stopImmediatePropagation();
        if(step==='start')leave();else cancel();
    },true);

    return {
        open(){step='start';message='';messageKind='';show();},
        // The friend has gone (or the link failed): back to the start with a note.
        // A 'drop' (not a 'bye') with a room to go back to reconnects.
        dropped(text,reason='bye'){leave(true);if(reason!=='bye'&&lastRoom){reconnect();return;}step='start';show();status(text,'bad');},
        // Opened from an invite link: straight to joining that room.
        // A spectator between fights.
        watching(){message='';messageKind='';step='watching';show();},
        openJoin(code){message='';messageKind='';step='join';typed.room=code;show();joinRoomCode(code);},
        // The input delay for the next match, from the latest round trips.
        delay(){const sorted=[...rtts].sort((a,b)=>a-b);if(link&&side===0)measure();return delayForRoundTrip(sorted.length?sorted[sorted.length>>1]:100);},
        leave,
        get link(){return link;},
        get isOpen(){return !root.hidden;},
    };
}
