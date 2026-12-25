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
import {hostRoom,joinRoom,cleanRoomCode,quickMatch} from './relay.mjs';

import {hostOffer,joinOffer} from './peer.mjs';
import {watchMatch} from './spectator.mjs';
import {onlineRecords} from './leaderboard.mjs';
import {createPartyHost,joinParty} from './party.mjs';
import {ownersOf} from './core/party.mjs';
export {hostOffer,joinOffer};
export function createOnlineLobby({root,project,onConnected,onLeave,onWatcher=null,onWatching=null,onRanked,partyRules=null,onParty=null,onPartyEnd=null}){
    const el=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
    // Which build and fight data this is. The ending changes when the menu's
    // messages do, so an older open page is told to reload instead of stalling.
    const gamePrint=()=>fightFingerprint(project())+'-party';
    // Fighters per side for the matches this player hosts or searches for.
    let size=1;
    // 2 v 2 with a person for each fighter: a room for four (party.mjs).
    let four=false,party=null;
    const FORMATS=['1 v 1 · One fighter each','2 v 2 · 2 players, two fighters each','2 v 2 · 4 players, one fighter each'];
    const format=()=>four?2:size-1;
    function closeParty(){const was=party;party=null;was?.close();}
    const button=(label,onclick,className='')=>{const node=el('button','menu-item online-button '+className);node.append(el('b','',label));node.onclick=onclick;return node;};
    let link=null,pending=null,room=null,lastRoom=null,side=0,step='start',message='',messageKind='',rtts=[];
    // What was typed or made survives a repaint.
    const typed={invite:'',reply:'',room:''};
    let searchTimer=null,lastMode='';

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
                        count++;live.send({t:'hello',print:gamePrint()});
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
    function stopPending(){
        clearTimeout(searchTimer);
        pending?.cancel?.();pending=null;room?.close();room=null;
    }
    // Closes the link and the screen; `quiet` when the app is already leaving.
    function leave(quiet=false){
        stopPending();stopWatchHost();
        closeParty();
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
        const titles={start:'Fight a friend on another computer',host:'Host a match',join:'Join a match',long:'Connect with long codes','long-host':'Host with long codes','long-join':'Join with long codes',mismatch:'Connected',quick:'Quick Match',public:'Quick Match'};
        titles.party='Four-player room';
        titles.reconnect='Connection lost';
        titles.records='My online record';
        titles.watch='Watch a match';titles.watching='Watching';
        const head=el('div','menu-head');head.append(el('span','menu-mode','ONLINE VERSUS'),el('h2','menu-prompt',titles[step]));
        const panel=el('div','online-panel');
        panel.style.cssText='max-height:70vh;overflow:auto';
        screen.append(head,panel);
        if(step==='start'){
            panel.append(el('p','online-text','One of you hosts and gets a room code. Send it to your friend; they join with it, and you\'re in.'),
                button('◀ '+FORMATS[format()]+' ▶',()=>{const next=(format()+1)%3;four=next===2;size=next?2:1;paint();},'online-format'),
                button('Host a match',()=>startHost(),'online-go'),button('Join a match',startJoin),
                button('Quick Match',()=>{step='public';status('');paint();}),
                button('Ranked arena',onRanked),
                button('Watch a match',()=>{stopPending();step='watch';status('');paint();}),button('Watch video share',watchMatch));
            if(messageKind==='bad'&&lastMode)panel.append(button('Retry '+lastMode,retry));
            const records=el('button','online-link','My online record · This device');
            records.onclick=()=>{step='records';status('');paint();};
            panel.append(records,button('Back',()=>leave(),'online-back'));
        }else if(step==='party'){
            paintParty(panel);
        }else if(step==='records'){
            const table=el('table');
            table.style.cssText='font-size:15px;line-height:1.65;text-align:right;font-variant-numeric:tabular-nums';
            const row=(values,tag='td')=>{
                const tr=el('tr');
                for(const value of values)tr.append(el(tag,'',value));
                tr.firstChild.style.textAlign='left';
                table.append(tr);
            };
            row(['Fighter','Wins','Losses','Draws','Win %'],'th');
            for(const r of onlineRecords(project().characters)){
                row([r.name,r.win,r.loss,r.draw,r.total?Math.round(100*r.rate)+'%':'—']);
            }
            panel.append(el('p','online-text','Completed online matches in this browser on this device only. Fighters are sorted by wins.'),
                table,button('Back',cancel,'online-back'));
        }else if(step==='public'){
            panel.append(el('p','online-text','Find a stranger playing the same build for a '+(size===2?'2 v 2':'1 v 1')+' match. A direct connection can reveal your network address to the other player. Only search if you are comfortable with that.'),
                button('Find opponent',search,'online-go'),button('Back',cancel,'online-back'));
        }else if(step==='quick'){
            panel.append(el('p','online-text','Looking for a player with matching game data.'),
                button('Cancel',cancel,'online-back'));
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

    // The four-player room: the code to share and the two teams. Clicking a
    // spot moves there, swapping with whoever has it.
    function paintParty(panel){
        const state=party?.state,code=party?.code;
        if(!state){panel.append(el('p','online-text','Opening the room…'),button('Cancel',cancel,'online-back'));return;}
        const room=el('div','online-room',code??'·····');
        const copyLink=button('Copy invite link',()=>copy(inviteLink(code),copyLink));copyLink.disabled=!code;
        const copyCode=button('Copy room code',()=>copy(code,copyCode));copyCode.disabled=!code;
        const share=el('div','party-share');share.append(room,copyLink,copyCode);
        const teams=el('div','party-teams');
        for(const team of [0,1]){
            const box=el('div','party-team party-team-'+(team+1));
            box.append(el('b','party-name','Team '+(team+1)));
            for(const seat of [team*2,team*2+1]){
                const id=state.seats[seat],mine=id===party.player;
                const spot=el('button','party-seat'+(id===null?' empty':'')+(mine?' mine':''));
                spot.append(el('b','',id===null?'Open spot':mine?'You':'Player '+(id+1)),
                    el('small','',[id===0?'Host':'',seat%2?'Starts on the bench':'Starts the fight'].filter(Boolean).join(' · ')));
                spot.disabled=mine;
                spot.onclick=()=>party?.ask({k:'seat',to:seat});
                box.append(spot);
            }
            teams.append(box);
        }
        const count=state.seats.filter(id=>id!==null).length,ready=!!ownersOf(state.seats);
        panel.append(share,teams);
        if(party.host){
            const start=button(count<4&&ready?'Start with '+count+' players':'Choose fighters',()=>party?.ask({k:'start'}),'online-go');
            start.disabled=!ready;panel.append(start);
        }
        panel.append(el('p','online-text',state.note||(count<4?'Waiting for friends: '+count+' of 4 here. '+(ready?'An open spot\'s fighter goes to the teammate.':'Each team needs a player.'):
                party.host?'Everyone is here.':'Everyone is here. The host starts.')),
            el('p','online-text party-how','You fight while your fighter is in. From the bench you can still press Assist to help or Tag to jump in.'),
            button('Leave the room',cancel,'online-back'));
    }
    // The room changed: this screen shows it until the host starts; after
    // that the app and its menus take over.
    function partyState(state){
        if(state.phase==='room'){step='party';message='';messageKind='';show();}else hide();
        onParty?.(party,state);
    }
    async function startParty(){
        stopPending();closeParty();lastMode='';lastRoom=null;step='party';status('');
        // The first state arrives while the room is still being made.
        let first=null;
        let made=null;
        made=createPartyHost({print:gamePrint(),rules:partyRules(),
            onState:state=>{if(made&&party===made)partyState(state);else first=state;},
            onCode:code=>openWatchers(code),
            onError:error=>{if(party!==made)return;closeParty();onPartyEnd?.();failed(error);}});
        party=made;partyState(first);
    }
    function enterParty(live){
        // attach() set this link up for two players; from here it is the room's.
        link=null;lastRoom=null;pending=null;
        const joined=joinParty(live,{
            onState:state=>{if(party===joined)partyState(state);},
            onEnd:()=>{
                if(party!==joined)return;
                party=null;onPartyEnd?.();
                step='start';show();status('The host closed the room or the connection dropped.','bad');
            }});
        party=joined;step='party';paint();
    }

    // The link dropped mid-session: the host re-hosts the same room and the
    // friend keeps knocking on it for about a minute and a half.
    function reconnect(){
        const was=lastRoom;stopPending();step='reconnect';message='';show();
        if(was.side===0)startHost(was.code);else joinRoomCode(was.code,6);
    }
    function cancel(){
        if(party){stopWatchHost();closeParty();onPartyEnd?.();root.hidden=false;}
        stopPending();step='start';status('');paint();}
    function failed(error){
        stopPending();step='start';status(error.message,'bad');paint();
    }
    function retry(){
        if(lastMode==='search')return search();
        if(lastMode==='host')return startHost();
        startJoin();
    }
    async function search(){
        stopPending();lastMode='search';step='quick';status('Searching…');paint();
        const controller=new AbortController();
        const attempt={cancel(){controller.abort();}};pending=attempt;
        searchTimer=setTimeout(()=>{if(pending===attempt)failed(Error('No opponent found yet. Try again.'));},45000);
        try{
            const queue=await quickMatch(gamePrint()+(size===2?'-2v2':''),({host,code})=>{
                if(pending!==attempt)return;
                stopPending();
                if(host)startHost(code,true);else joinRoomCode(code,1,true);
            },{signal:controller.signal});
            if(pending===attempt)room=queue;else queue.close();
        }catch(error){if(pending===attempt)failed(error);}
    }
    // Room codes: the host's invite waits on the brokers until a friend knocks.
    async function startHost(code,quick=false){
        if(four&&!code&&!quick&&partyRules){void startParty();return;}
        stopPending();lastMode=quick?'search':'host';step=quick?'quick':code?'reconnect':'host';paint();
        status(quick?'Opponent found. Connecting…':code?'Waiting for your friend to come back…':'Making your room code…');
        const attempt={};pending=attempt;
        let made=null,hosted=null;
        try{
            made=await hostOffer();if(pending!==attempt){made.cancel();return;}
            pending=made;
            hosted=await hostRoom(made.code,async reply=>{
                if(pending!==made)return;
                status('Your friend is joining…');
                try{const live=await made.accept(reply);if(pending!==made){live.close();return;}room?.close();room=null;attach(live,0,quick?null:hosted.code);}
                catch(error){if(pending===made)failed(error.message==='timeout'?Error('The link failed. Please retry.'):error);}
            },code);
            if(pending!==made){hosted.close();return;}
            if(quick){
                room=hosted;
                searchTimer=setTimeout(()=>{if(pending===made)failed(Error('Opponent did not connect.'));},35000);
                return;
            }
            room=hosted;if(code)return;status('Waiting for your friend…');paint();
        }catch(error){if(pending===attempt||made&&pending===made)failed(error);}
    }
    function startJoin(){stopPending();step='join';status('');paint();}
    async function joinRoomCode(text,tries=1,quick=false){
        if(pending||room)return;
        lastMode=quick?'search':'join';
        const code=quick?text:cleanRoomCode(text);
        if(!code){status('Room codes are 5 letters and numbers, like K7Q2M.','bad');return;}
        const mine=step;
        status(mine==='reconnect'?'Reconnecting…':'Looking for the room…');
        const controller=new AbortController();
        const attempt={cancel(){controller.abort();}};pending=attempt;
        let waiting=null;
        try{
            const joined=await joinRoom(code,async invite=>{
                waiting=await joinOffer(invite);
                if(pending!==attempt){waiting.cancel();throw Error('cancelled');}
                pending=waiting;status('Found it. Connecting…');
                return waiting.code;
            },25000,'',controller.signal); // Four-player rooms let friends in one at a time.
            if(pending!==waiting){joined.close();return;}
            room=joined;
            const live=await waiting.connected();
            if(pending!==waiting){live.close();return;}
            room?.close();room=null;attach(live,1,quick?null:code);
        }catch(error){
            if(error.message==='cancelled'||(pending!==attempt&&(!waiting||pending!==waiting)))return;
            if(quick){failed(Error('Opponent could not connect. Please retry.'));return;}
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
        const print=gamePrint();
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
        lastMode='';
        stopPending();step='long-host';typed.reply='';paint();status('Making your invite code…');
        try{const made=await hostOffer();if(step!=='long-host'){made.cancel();return;}pending=made;status('');paint();}
        catch(error){status('Could not make a code: '+error.message,'bad');}
    }
    function startLongJoin(){stopPending();lastMode='';step='long-join';typed.invite='';status('');paint();}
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
        clearTimeout(searchTimer);
        pending=null;link=live;side=mySide;rtts=[];lastRoom=code?{code,side:mySide}:null;
        const print=gamePrint();
        link.on.ping=message=>link.send({t:'pong',at:message.at});
        link.on.pong=message=>{
            if(!Number.isFinite(message.at))return;
            rtts.push(Math.max(0,performance.now()-message.at));
            if(rtts.length>5)rtts.shift();
        };
        link.on.hello=message=>{
            if(message.print!==print){step='mismatch';status('');show();return;}
            status('');
            if(message.party){enterParty(live);return;}
            hide();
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
        const current=link;
        rtts=[];
        for(let i=0;i<5;i++)setTimeout(()=>current?.send({t:'ping',at:performance.now()}),i*120);
    }
    // Esc steps back: out of any connect step to the start, out of the start to the title.
    window.addEventListener('keydown',event=>{
        if(root.hidden||event.code!=='Escape'||event.target?.closest?.('textarea,dialog')||document.querySelector('.league[open]'))return;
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
        ping(){return link&&rtts.length?Math.round([...rtts].sort((a,b)=>a-b)[rtts.length>>1]):null;},
        // The input delay for the next match, from the latest round trips.
        delay(){const sorted=[...rtts].sort((a,b)=>a-b);if(link&&side===0)measure();return delayForRoundTrip(sorted.length?sorted[sorted.length>>1]:100);},
        leave,
        get link(){return link;},
        get size(){return size;},set size(value){size=value;},
        get isOpen(){return !root.hidden;},
    };
}
