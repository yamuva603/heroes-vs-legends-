import {createHash,randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {createMatchFlow} from '../hvl-engine/core/match-flow.mjs';
import {withPulseTuning} from '../hvl-engine/pulse-tuning.mjs';
import {fightFingerprint} from '../hvl-engine/core/lockstep.mjs';

const commands=new Set('left right down up jump dash lp mp hp lk mk hk arcade-heavy special throw signature pushblock assist tag'.split(' '));
function normalize(frame){
    const input={};
    for(const field of ['press','release','held']){
        const list=frame?.[field];
        if(!Array.isArray(list)||list.length>32||list.some(key=>!commands.has(key)))throw Error('Invalid controls');
        input[field]=list;
    }
    for(const key of ['left','right','up','down'])if(frame[key]===true)input[key]=true;
    return input;
}

// The server runs its own copy of the game. Neither player can submit
// scores, opponent inputs, hit events, stage data or a claimed winner.
export function createLeague(project,file,{now=Date.now,seconds=99,flowOptions}={}){
    const db=new DatabaseSync(file);
    db.exec(`CREATE TABLE IF NOT EXISTS fighters (
        account TEXT PRIMARY KEY, name TEXT UNIQUE, rating INTEGER DEFAULT 1000,
        wins INTEGER DEFAULT 0, losses INTEGER DEFAULT 0, draws INTEGER DEFAULT 0)`);
    const read=db.prepare('SELECT name,rating,wins,losses,draws FROM fighters WHERE account=?');
    const create=db.prepare('INSERT INTO fighters(account,name) VALUES (?,?)');
    const top=db.prepare('SELECT name,rating,wins,losses,draws FROM fighters WHERE wins+losses+draws>0 ORDER BY rating DESC,wins DESC,name LIMIT 50');
    const update=db.prepare('UPDATE fighters SET rating=rating+?,wins=wins+?,losses=losses+?,draws=draws+? WHERE account=?');
    const version=fightFingerprint(project),config=withPulseTuning(project);
    config.rules={...config.rules,arcadeImpact:true};
    const sessions=new Map();
    function finish(game,winner,reason){
        if(game.done)return;
        const [a,b]=game.players;
        const expected=1/(1+10**((b.profile.rating-a.profile.rating)/400));
        const delta=Math.round(32*((winner===null?.5:winner===0?1:0)-expected));
        db.exec('BEGIN IMMEDIATE');
        try{
            if(reason!=='void')game.players.forEach((p,i)=>update.run(i?-delta:delta,+(winner===i),+(winner===1-i),+(winner===null),p.id));
            db.exec('COMMIT');
        }catch(e){db.exec('ROLLBACK');throw e;}
        game.done={winner,reason,at:now()};
        for(const p of game.players)p.profile=read.get(p.id);
        game.flow=null;
    }
    function sweep(){
        const t=now();
        for(const p of sessions.values()){
            const g=p.game;
            if(!g){if(t-p.last>10000)sessions.delete(p.id);continue;}
            if(g.done){if(t-g.done.at>60000)sessions.delete(p.id);continue;}
            if(t-p.progress>18000){
                const other=g.players[1-p.side];
                if(!g.started||t-other.progress>18000)finish(g,null,'void');
                else finish(g,other.side,'forfeit');
            }
        }
    }
    function pair(p){
        let opponent,nearest=Infinity;
        for(const q of sessions.values()){
            if(q===p||q.game)continue;
            const gap=Math.abs(p.profile.rating-q.profile.rating);
            if(gap<nearest&&gap<=150+Math.floor((now()-Math.min(p.entered,q.entered))/1000)*20){
                opponent=q;nearest=gap;
            }
        }
        if(!opponent)return;
        const players=[opponent,p],ids=players.map(q=>q.fighter);
        const settings={ids,seconds,stageId:'tokyo-station',bots:[false,false],training:{enabled:false}};
        const game={players,settings,frame:0,started:false,flow:createMatchFlow(config,settings,flowOptions)};
        players.forEach((q,i)=>Object.assign(q,{game,side:i,progress:now(),frames:[],sent:0}));
    }
    function request({action,token,fighter,version:build,ticket,from,frames,ack}){
        if(action==='board')return {top:top.all(),version};
        if(!/^[0-9a-f]{64}$/.test(token))throw Error('Missing player key');
        const id=createHash('sha256').update(token).digest('hex');
        let p=sessions.get(id);
        if(action==='join'){
            sweep();p=sessions.get(id);
            if(build!==version)throw Error('Update the game before joining ranked');
            if(!project.characters.some(c=>c.id===fighter))throw Error('Unknown fighter');
            if(p&&!p.game?.done)throw Error('Already queued or fighting on this device');
            if(sessions.size>=256)throw Error('League full');
            if(!read.get(id))create.run(id,'Player '+id.slice(0,8).toUpperCase());
            p={id,profile:read.get(id),fighter,ticket:randomUUID(),entered:now(),last:now()};
            sessions.set(id,p);
        }else if(!p||p.ticket!==ticket)throw Error('Session expired');
        p.last=now();
        if(action==='leave'){
            if(p.game&&!p.game.done)finish(p.game,p.game.started?1-p.side:null,p.game.started?'forfeit':'void');
            sessions.delete(id);return {left:true};
        }
        if(!p.game)pair(p);
        const g=p.game;
        const result={ticket:p.ticket,profile:p.profile};
        if(!g)return result;
        const other=g.players[1-p.side];
        if(action==='tick'&&!g.done){
            if(!Array.isArray(frames)||frames.length>16||!Number.isInteger(from)||from<0||from>p.sent||
                from+frames.length>g.frame+16)throw Error('Invalid frame range');
            const fresh=frames.slice(p.sent-from).map(normalize);
            if(fresh.length){
                p.frames.push(...fresh);p.sent+=fresh.length;p.progress=now();
                if(!g.started&&other.sent)g.started=now()||1;
            }
            const max=g.started?Math.floor((now()-g.started)*.06)+12:0;
            while(g.frame<max&&g.players.every(q=>q.sent>g.frame)){
                const inputs=g.players.map(q=>q.frames[g.frame]);
                if(g.flow.phase==='outro'&&inputs.some(i=>i.press.some(b=>!['left','right','down','up'].includes(b))))g.flow.skip();
                g.flow.step(...inputs);g.frame++;
                if(g.flow.phase==='over'){finish(g,g.flow.winner,'played');break;}
            }
        }
        const start=Number.isSafeInteger(ack)&&ack>=0?Math.min(ack,g.frame):0;
        return {...result,profile:p.profile,side:p.side,settings:g.settings,opponent:other.profile.name,
            accepted:p.sent,from:start,frames:other.frames.slice(start,Math.min(start+24,g.frame)),done:g.done};
    }
    return {request,sweep,close:()=>db.close(),version};
}
