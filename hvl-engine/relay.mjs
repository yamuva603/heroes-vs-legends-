// Room codes for online versus. Two browsers can't find each other on their
// own, so for the few seconds it takes to connect they swap their connection
// details (the long invite and reply codes) through free public MQTT brokers,
// keyed by a short room code. After that the brokers are dropped and the fight
// runs browser to browser. Two brokers are used at once, so one being down
// doesn't stop anyone; every message is handled at most once.
//
//   host                                   friend
//   listens on <room>/join, <room>/answer  listens on <room>/offer
//                                     <-   knock {g} on <room>/join (repeats)
//   offer {g,code} on <room>/offer    ->
//                                     <-   answer {g,code} on <room>/answer
//   both close the brokers once the direct link opens
//
// Only the room code is shared; anyone who has it can knock, and the host
// takes the first friend only. Spectators knock on the same room under the
// 'w' channel (<room>/wjoin and so on), and the host takes each in turn.

export const BROKERS=['wss://broker.hivemq.com:8884/mqtt','wss://broker.emqx.io:8084/mqtt'];
const TOPIC='mythsmayhem/v1/';
// No 0/O, 1/I/L: easy to read out over voice chat.
export const ROOM_LETTERS='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ROOM_LENGTH=5;

export function makeRoomCode(random=Math.random){
    let code='';
    for(let i=0;i<ROOM_LENGTH;i++)code+=ROOM_LETTERS[Math.floor(random()*ROOM_LETTERS.length)];
    return code;
}
// What the friend typed, tidied: upper case, no spaces or dashes; null if it
// can't be a room code.
export function cleanRoomCode(text){
    const code=String(text??'').toUpperCase().replace(/[\s-]+/g,'');
    return code.length===ROOM_LENGTH&&[...code].every(char=>ROOM_LETTERS.includes(char))?code:null;
}

// ---- MQTT 3.1.1 over a websocket, just the parts needed here --------------
const encoder=new TextEncoder(),decoder=new TextDecoder();
function remaining(length){
    const bytes=[];
    do{let byte=length%128;length=Math.floor(length/128);if(length>0)byte|=128;bytes.push(byte);}while(length>0);
    return bytes;
}
const text=value=>{const bytes=encoder.encode(value);return [bytes.length>>8,bytes.length&255,...bytes];};
export function packet(header,body){return new Uint8Array([header,...remaining(body.length),...body]);}
export const connectPacket=clientId=>packet(0x10,[...text('MQTT'),4,0x02,0,60,...text(clientId)]);
export const subscribePacket=(id,topic)=>packet(0x82,[id>>8,id&255,...text(topic),0]);
export const publishPacket=(topic,message)=>packet(0x30,[...text(topic),...encoder.encode(message)]);
// Splits whatever has arrived into whole packets; returns the leftover bytes.
export function readPackets(bytes,onPacket){
    let at=0;
    while(bytes.length-at>=2){
        let length=0,scale=1,index=at+1,byte;
        do{if(index>=bytes.length)return bytes.slice(at);byte=bytes[index++];length+=(byte&127)*scale;scale*=128;}while(byte&128);
        if(bytes.length<index+length)break;
        const body=bytes.subarray(index,index+length);
        if(bytes[at]>>4===3){
            const size=(body[0]<<8)|body[1];
            onPacket(decoder.decode(body.subarray(2,2+size)),decoder.decode(body.subarray(2+size)));
        }else if(bytes[at]>>4===2)onPacket(null,null,body[1]);
        at=index+length;
    }
    return bytes.slice(at);
}

function broker(url,onMessage){
    return new Promise((resolve,reject)=>{
        let socket;
        try{socket=new WebSocket(url,'mqtt');}catch(error){reject(error);return;}
        socket.binaryType='arraybuffer';
        let pending=new Uint8Array(0),ping=null,nextId=1;
        const timer=setTimeout(()=>{socket.close();reject(Error('timeout'));},6000);
        const client={
            subscribe(topic){if(socket.readyState===1)socket.send(subscribePacket(nextId++,topic));},
            publish(topic,message){if(socket.readyState===1)socket.send(publishPacket(topic,message));},
            close(){clearInterval(ping);clearTimeout(timer);try{socket.close();}catch{}},
        };
        socket.onopen=()=>socket.send(connectPacket('mm'+Math.random().toString(36).slice(2,12)));
        socket.onmessage=event=>{
            const fresh=new Uint8Array(event.data),joined=new Uint8Array(pending.length+fresh.length);
            joined.set(pending);joined.set(fresh,pending.length);
            pending=readPackets(joined,(topic,message,refused)=>{
                if(topic===null){
                    clearTimeout(timer);
                    if(refused){client.close();reject(Error('refused'));return;}
                    ping=setInterval(()=>{if(socket.readyState===1)socket.send(new Uint8Array([0xC0,0]));},30000);
                    resolve(client);
                }else onMessage(topic,message);
            });
        };
        socket.onerror=()=>{clearTimeout(timer);reject(Error('unreachable'));};
        socket.onclose=()=>{clearInterval(ping);};
    });
}

// Opens every broker that answers; fails only if none do.
export async function openRelay(onMessage){
    const opened=await Promise.allSettled(BROKERS.map(url=>broker(url,onMessage)));
    const live=opened.filter(result=>result.status==='fulfilled').map(result=>result.value);
    if(!live.length)throw Error('Could not reach the matchmaking service. Check your internet, or use long codes instead.');
    return {
        subscribe(topic){for(const client of live)client.subscribe(topic);},
        publish(topic,message){for(const client of live)client.publish(topic,message);},
        close(){for(const client of live)client.close();},
    };
}

const parse=message=>{try{return JSON.parse(message);}catch{return null;}};

// The host's side. offerCode is the invite code from hostOffer(); onAnswer
// gets the friend's reply code once. Returns {code, close}.
export async function hostRoom(offerCode,onAnswer,room=makeRoomCode(),channel=''){
    // A friend who got the invite but never answered (closed the page, say)
    // stops holding the room after a while.
    let guest=null,answered=false,knocked=0;
    const relay=await openRelay((topic,message)=>{
        const value=parse(message);if(!value?.g)return;
        if(topic===TOPIC+room+'/'+channel+'join'){
            if(guest!==value.g&&Date.now()-knocked>12000)guest=value.g;
            if(guest===value.g)knocked=Date.now();
            if(value.g===guest&&!answered)relay.publish(TOPIC+room+'/'+channel+'offer',JSON.stringify({g:guest,code:offerCode}));
        }else if(topic===TOPIC+room+'/'+channel+'answer'&&value.g===guest&&!answered&&typeof value.code==='string'){
            answered=true;onAnswer(value.code);
        }
    });
    relay.subscribe(TOPIC+room+'/'+channel+'join');relay.subscribe(TOPIC+room+'/'+channel+'answer');
    return {code:room,close:()=>relay.close()};
}

// The friend's side: knocks until the host's invite arrives (or `wait` ms
// pass), then sends the reply that makeReply(invite) gives back.
export async function joinRoom(room,makeReply,wait=15000,channel='',signal){
    const me=Math.random().toString(36).slice(2,12);
    let knock=null,timer=null,done=false;
    let finish;const result=new Promise((resolve,reject)=>{finish={resolve,reject};});
    const relay=await openRelay(async(topic,message)=>{
        const value=parse(message);
        if(done||topic!==TOPIC+room+'/'+channel+'offer'||value?.g!==me||typeof value.code!=='string')return;
        done=true;clearInterval(knock);clearTimeout(timer);
        try{
            const reply=await makeReply(value.code);
            // Sent twice, a moment apart, in case the first is lost.
            const send=()=>relay.publish(TOPIC+room+'/'+channel+'answer',JSON.stringify({g:me,code:reply}));
            send();setTimeout(send,1500);
            finish.resolve();
        }catch(error){finish.reject(error);}
    });
    if(signal?.aborted){relay.close();throw Error('cancelled');}
    relay.subscribe(TOPIC+room+'/'+channel+'offer');
    const send=()=>relay.publish(TOPIC+room+'/'+channel+'join',JSON.stringify({g:me}));
    const first=setTimeout(send,300);knock=setInterval(send,1500);
    const cancel=()=>{done=true;clearTimeout(first);clearTimeout(timer);clearInterval(knock);finish.reject(Error('cancelled'));};
    signal?.addEventListener('abort',cancel,{once:true});
    timer=setTimeout(()=>{if(done)return;done=true;clearInterval(knock);finish.reject(Error('No match found with that code. Check it with your friend; they need to be on the Host screen.'));},wait);
    try{await result;}catch(error){relay.close();throw error;}
    finally{signal?.removeEventListener('abort',cancel);}
    return {close:()=>{clearInterval(knock);relay.close();}};
}

// Public queue messages contain temporary IDs only. Two peers must pick
// each other before entering a separate room. No retained broker messages.
export async function quickMatch(version,onPair,{open=openRelay,random=Math.random,signal}={}){
    const queue=TOPIC+'quick/'+version;
    const id=makeRoomCode(random)+makeRoomCode(random);
    let chosen=null,until=0,done=false,beat;
    const send=(type,to)=>relay.publish(queue,JSON.stringify({type,id,to}));
    const close=()=>{
        if(done)return;
        done=true;clearInterval(beat);relay.close();
        signal?.removeEventListener('abort',close);
    };
    const relay=await open((topic,text)=>{
        const m=parse(text);
        if(done||topic!==queue||typeof m?.id!=='string'||m.id===id||m.id.length!==10||
            ![...m.id].every(c=>ROOM_LETTERS.includes(c)))return;
        if(chosen&&Date.now()>until)chosen=null;
        if(chosen&&chosen!==m.id)return;
        const host=id<m.id;
        if(host&&m.type==='seek'){
            if(!chosen){chosen=m.id;until=Date.now()+5000;}
            send('pick',m.id);
        }else if(!host&&m.type==='pick'&&m.to===id){
            chosen=m.id;until=Date.now()+5000;
            send('accept',m.id);
        }else if(chosen===m.id&&m.to===id&&m.type===(host?'accept':'ready')){
            if(host)send('ready',m.id);
            const code=host?id+m.id:m.id+id;
            close();
            onPair({host,code});
        }
    });
    if(signal?.aborted){close();return {close};}
    signal?.addEventListener('abort',close,{once:true});
    relay.subscribe(queue);
    beat=setInterval(()=>send('seek'),1400);
    send('seek');
    return {close};
}
