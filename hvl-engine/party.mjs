// The four-player room's connections. Everyone links to the host, who passes
// each player's inputs on to the others, so a room of four needs three links.
// The host keeps the room (core/party.mjs) and sends its state after every
// change; the app and menus just follow that state.
//   hello {print,party}   party {state,you,code}   pm {k,...} (to the host)
//   in {n,f,i,p}   sum {n,f,s} (from the host)   ping/pong {at}
import {createPartyRoom} from './core/party.mjs';
import {hostOffer} from './peer.mjs';
import {hostRoom} from './relay.mjs';

const MAX_GUESTS=3;

export function createPartyHost({print,rules,onState,onCode,onError,offer=hostOffer,open=hostRoom,now=()=>performance.now()}){
    const room=createPartyRoom(rules),guests=new Map(),trips=new Map();
    let code,offered=null,joining=0,closed=false,round=0;
    const party={
        player:0,host:true,on:{},
        get state(){return room.state;},
        get code(){return code;},
        // The slowest player's round trip.
        get rtt(){return trips.size?Math.max(...trips.values()):undefined;},
        ask(message){if(!closed&&room.apply(0,message))share();},
        send(message){for(const link of guests.values())link.send(message);},
        close(){
            if(closed)return;
            closed=true;shut();clearInterval(beat);
            for(const link of guests.values()){link.onClose=null;link.close();}
            guests.clear();
        },
    };
    const beat=setInterval(()=>party.send({t:'ping',at:now()}),2000);
    function share(){
        const state=structuredClone(room.state);
        for(const [id,link] of guests)link.send({t:'party',state,you:id,code});
        onState(state);
        if(state.phase==='room')void admit();else shut();
    }
    const wanted=()=>!closed&&room.state.phase==='room'&&guests.size+joining<MAX_GUESTS;
    function shut(){round++;offered?.cancel();offered=null;}
    // Keeps one invite waiting on the room code until the room is full. The
    // next goes up as soon as somebody answers, so friends who all click the
    // link together get in one after another.
    async function admit(){
        if(offered||!wanted())return;
        const mine=++round;let made=null,hosted=null;
        offered={cancel(){hosted?.close();made?.cancel();}};
        const current=()=>mine===round&&!closed;
        try{
            made=await offer();
            if(!current()){made.cancel();return;}
            const answered=made;
            hosted=await open(answered.code,async reply=>{
                if(!current())return;
                offered=null;round++;joining++;
                hosted?.close();void admit();
                try{add(await answered.accept(reply));}catch{answered.cancel();}
                finally{joining--;void admit();}
            },code);
            if(!current()){hosted.close();return;}
            if(!code){code=hosted.code;onCode?.(code);share();}
        }catch(error){
            if(!current())return;
            offered=null;made?.cancel();
            if(!code)onError?.(error);else setTimeout(()=>void admit(),3000);
        }
    }
    function add(link){
        const id=[1,2,3].find(at=>!guests.has(at));
        // The friend's game must match before they get a seat.
        if(id===undefined||closed||room.state.phase!=='room'){link.close();return;}
        guests.set(id,link);
        const drop=()=>{
            if(!guests.delete(id))return;
            trips.delete(id);
            if(room.apply(id,{k:'leave'}))share();else void admit();
        };
        link.onClose=drop;
        link.on.hello=message=>{if(message.print===print&&room.apply(id,{k:'join'}))share();};
        link.on.ping=message=>link.send({t:'pong',at:message.at});
        link.on.pong=message=>{if(Number.isFinite(message.at)){trips.set(id,Math.max(0,now()-message.at));party.on.ping?.();}};
        link.on.pm=message=>{if(room.apply(id,message))share();};
        link.on.in=message=>{
            const signed={t:'in',n:message.n,f:message.f,i:message.i,p:id};
            for(const [other,to] of guests)if(other!==id)to.send(signed);
            party.on.in?.(signed);
        };
        link.send({t:'hello',print,party:true});
    }
    room.apply(0,{k:'join'});
    share();
    return party;
}

// A friend's side, over the link to the host.
export function joinParty(link,{onState,onEnd,now=()=>performance.now()}){
    let state=null,player=null,code=null,rtt,closed=false;
    const party={
        host:false,on:{},
        get player(){return player;},get state(){return state;},get code(){return code;},get rtt(){return rtt;},
        ask(message){link.send({...message,t:'pm'});},
        send(message){link.send(message);},
        close(){if(closed)return;closed=true;clearInterval(beat);link.onClose=null;link.close();},
    };
    const beat=setInterval(()=>link.send({t:'ping',at:now()}),2000);
    link.on.ping=message=>link.send({t:'pong',at:message.at});
    link.on.pong=message=>{if(Number.isFinite(message.at)){rtt=Math.max(0,now()-message.at);party.on.ping?.();}};
    link.on.party=message=>{state=message.state;player=message.you;code=message.code;onState(state);};
    // The host's own inputs come unsigned; everyone else's are signed.
    link.on.in=message=>party.on.in?.({p:0,...message});
    link.on.sum=message=>party.on.sum?.(message);
    link.onClose=reason=>{if(closed)return;closed=true;clearInterval(beat);onEnd(reason);};
    return party;
}
