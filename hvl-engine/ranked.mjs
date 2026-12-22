import {fightFingerprint} from './core/lockstep.mjs';

function endpoint(value){
    const url=new URL(value);
    if(url.protocol!=='https:'&&!(url.protocol==='http:'&&['127.0.0.1','localhost'].includes(url.hostname)))
        throw Error('Use HTTPS or a local server');
    return url.origin+'/ranked';
}
function identity(url){
    const name='hvl-league-key:'+url;
    if(!localStorage.getItem(name)){
        const bytes=crypto.getRandomValues(new Uint8Array(32));
        localStorage.setItem(name,Array.from(bytes,v=>v.toString(16).padStart(2,'0')).join(''));
    }
    return localStorage.getItem(name);
}
async function post(url,data){
    const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(data),signal:AbortSignal.timeout(data.action==='tick'?4500:25000),credentials:'omit',redirect:'error'});
    if(response.status===404)throw Error('No league here. Enter a ranked server address.');
    const result=await response.json();
    if(result.error)throw Error(result.error);
    return result;
}

// The league sends only frames it has simulated, in order. A lost response
// is safe to retry because each batch has an absolute starting frame.
export function rankedLink(url,token,joined,{receive,ping,end}){
    let accepted=0,ack=0,closed=false,timer,failures=0;
    const pending=[];
    const link={
        ranked:true,
        send(m){if(!closed&&m.t==='in'&&m.f===accepted+pending.length)pending.push(m.i);},
        close(){
            clearTimeout(timer);
            if(!closed)void post(url,{token,ticket:joined.ticket,action:'leave'}).catch(()=>{});
            closed=true;
        }
    };
    async function pump(){
        if(closed)return;
        const before=performance.now();
        try{
            const reply=await post(url,{action:'tick',token,ticket:joined.ticket,from:accepted,frames:pending.slice(),ack});
            if(closed)return;
            failures=0;
            ping(performance.now()-before);
            pending.splice(0,reply.accepted-accepted);accepted=reply.accepted;
            for(const frame of reply.frames)receive(ack++,frame);
            if(reply.done){
                closed=true;link.result=reply;
                if(reply.done.reason!=='played')end(reply.done.reason==='void'?'Match cancelled. No rating change.':
                    (reply.done.winner===joined.side?'Opponent disconnected. You win.':'Connection lost. Match forfeited.')+' Rating '+reply.profile.rating);
                return;
            }
        }catch{
            if(closed)return;
            if(++failures>=4){link.close();end('Connection to the league was lost. Check the standings for your result.');return;}
        }
        timer=setTimeout(pump,failures?400:16);
    }
    timer=setTimeout(pump,0);
    return link;
}

export function openRanked(project,start){
    const dialog=document.createElement('dialog');
    dialog.className='league';
    dialog.innerHTML=`<h2>Ranked arena</h2>
        <label>League server<input type="url" placeholder="https://league.example.org" /></label>
        <label>Fighter<select></select></label>
        <p>Best of three · Tokyo Station · 99 seconds</p>
        <p>Ratings belong to this browser on this league. Leaving a live fight counts as a loss. Clearing site data loses your player key.</p>
        <div><button>Find ranked match</button><button>Standings</button><button>Back</button></div>
        <p role="status"></p><ol></ol>`;
    const [queue,board,back]=dialog.querySelectorAll('button');
    const field=dialog.querySelector('input'),fighter=dialog.querySelector('select'),message=dialog.querySelector('[role]'),list=dialog.querySelector('ol');
    field.value=localStorage.getItem('hvl-league-host')||(location.protocol==='file:'?'':location.origin);
    for(const c of project.characters)fighter.add(new Option(c.name,c.id));
    let waiting=null;
    function cancel(){
        if(waiting?.ticket)void post(waiting.url,{...waiting,action:'leave'}).catch(()=>{});
        waiting=null;
    }
    dialog.onclose=()=>{cancel();dialog.remove();};
    back.onclick=()=>dialog.close();
    function busy(value){queue.disabled=board.disabled=field.disabled=fighter.disabled=value;back.textContent=value?'Cancel':'Back';}
    async function run(join){
        list.replaceChildren();busy(true);
        message.textContent='Connecting…';
        try{
            const url=endpoint(field.value);
            const result=await post(url,{action:'board'});
            if(!dialog.open)return;
            localStorage.setItem('hvl-league-host',new URL(url).origin);
            if(!join){
                message.textContent=result.top.length?'League standings · Elo · W/L/D':'No completed matches yet.';
                for(const row of result.top){
                    const item=document.createElement('li');
                    item.textContent=row.name+' · '+row.rating+' · '+[row.wins,row.losses,row.draws].join('/');
                    list.append(item);
                }
                return;
            }
            const token=identity(url);
            let state=await post(url,{action:'join',fighter:fighter.value,token,version:fightFingerprint(project)});
            waiting={token,ticket:state.ticket,url};
            if(!dialog.open){cancel();return;}
            while(!state.settings){
                message.textContent=state.profile.name+' · '+state.profile.rating+' · Waiting for a rival…';
                await new Promise(resolve=>setTimeout(resolve,750));
                if(!dialog.open)return;
                state=await post(url,{action:'poll',ticket:state.ticket,token});
                if(!dialog.open)return;
            }
            if(state.done)throw Error('Opponent left before the match started');
            waiting=null;dialog.close();start(url,token,state);
        }catch(error){
            cancel();message.textContent=error instanceof TypeError?'League unavailable. Check the server address and connection.':error.message;
        }finally{busy(false);}
    }
    queue.onclick=()=>run(true);board.onclick=()=>run(false);
    document.body.append(dialog);dialog.showModal();
}
