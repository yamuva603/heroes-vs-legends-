// Online 2 v 2 with a person for each fighter. DOM-free, so tests can drive it.
//
// Four seats: 0 and 1 are Team 1, 2 and 3 are Team 2; the first seat of a team
// starts the fight. Each player owns their seat's fighter. A teammate's empty
// seat is theirs too, so three people (or two) can play. Player 0 hosts.
import {EMPTY_INPUT} from './lockstep.mjs';

// Who controls each fighter, [[lead,partner],[lead,partner]], or null while a
// team has nobody.
export function ownersOf(seats){
    const owners=[[seats[0]??seats[1],seats[1]??seats[0]],[seats[2]??seats[3],seats[3]??seats[2]]];
    return owners.every(team=>Number.isInteger(team[0]))?owners:null;
}

// One input per side from every player's: whoever owns the fighter that is in
// controls it, and their partner on the bench can only call an assist or tag
// in: with those buttons, or Special and Throw (controllers start without a
// Tag or Assist button).
const CALLS={tag:'tag',throw:'tag',assist:'assist',special:'assist'};
export function mergeInputs(inputs,owners,teams){
    return owners.map((team,side)=>{
        const active=teams[side]?.activeIndex??0,lead=inputs[team[active]]??EMPTY_INPUT,mate=team[1-active];
        if(mate===team[active])return lead;
        const calls=(inputs[mate]?.press??[]).map(button=>Object.hasOwn(CALLS,button)?CALLS[button]:null).filter(Boolean);
        // A call is aimed with the caller's own directions.
        const {left,right,down}=inputs[mate]??{};
        return calls.length?{...lead,press:[...new Set([...lead.press,...calls])],aim:{left:!!left,right:!!right,down:!!down}}:lead;
    });
}

// core/lockstep.mjs for any number of players: a frame runs once everyone's
// input for it is in, and inputs are taken up to `rollback` frames ahead.
// `player` is this one and `players` everybody, by number; inputs come out as
// {player: input}.
export function createPartyLockstep({player,players,rollback=10}){
    if(!players.includes(player))throw Error('This player is not in the match');
    const inputs=new Map(players.map(id=>[id,new Map()])),last=new Map(players.map(id=>[id,EMPTY_INPUT]));
    let frame=0,next=0;
    return {
        get frame(){return frame;},
        get pending(){return next-frame;},
        needsLocal(){return next-frame<rollback;},
        local(input){
            if(!this.needsLocal())return null;
            const at=next++,copy=structuredClone(input);
            inputs.get(player).set(at,copy);
            return {frame:at,input:copy};
        },
        receive(from,at,input){
            const theirs=inputs.get(from);
            if(theirs&&from!==player&&Number.isSafeInteger(at)&&at>=frame&&at<frame+240&&!theirs.has(at))theirs.set(at,input);
        },
        ready(){return players.every(id=>inputs.get(id).has(frame));},
        // Who the fight is waiting for.
        missing(){return players.filter(id=>!inputs.get(id).has(frame));},
        take(){
            if(!this.ready())return null;
            const all={};
            for(const id of players){all[id]=structuredClone(inputs.get(id).get(frame));last.set(id,all[id]);inputs.get(id).delete(frame);}
            frame++;
            return all;
        },
        // The frames ahead that this player has already pressed; everyone
        // else is taken to go on holding what they held.
        preview(){
            const ahead=[],held=new Map(last);
            for(let at=frame;at<frame+rollback;at++){
                if(!inputs.get(player).has(at))break;
                const all={};
                for(const id of players){all[id]=inputs.get(id).get(at)??{...held.get(id),press:[],release:[]};held.set(id,all[id]);}
                ahead.push(all);
            }
            return ahead;
        },
    };
}

// The room everyone shares. The host keeps the only real one: players ask for
// changes, the host applies them here and sends everyone the new state.
//   room -> select -> stage -> fight -> (rematch) fight or select
// `roster` lists the fighter ids, `stages` and `times` how many there are.
export function createPartyRoom({roster,stages,times,time=0}){
    const state={phase:'room',seats:[null,null,null,null],picks:[null,null,null,null],cursors:{},stage:0,time,match:0,votes:{},note:''};
    const people=()=>state.seats.filter(id=>id!==null);
    const slots=id=>{const owners=ownersOf(state.seats)?.flat()??[];return [0,1,2,3].filter(slot=>owners[slot]===id);};
    const within=(value,count)=>Number.isInteger(value)&&value>=0&&value<count;
    function toSelect(){state.phase='select';state.picks=[null,null,null,null];state.cursors={};state.votes={};}
    function fight(){state.phase='fight';state.match++;state.votes={};}
    // Applies one request; false when it changed nothing.
    function apply(id,message){
        const {phase,seats,picks}=state,host=id===0,seat=seats.indexOf(id);
        if(message.k==='join'){
            if(seat>=0||phase!=='room')return false;
            // The emptier team, so four friends land two and two.
            const free=[0,2,1,3].find(at=>seats[at]===null);
            if(free===undefined)return false;
            seats[free]=id;state.note='';return true;
        }
        if(seat<0)return false;
        if(message.k==='leave'){
            seats[seat]=null;delete state.votes[id];
            if(phase!=='room'){state.phase='room';state.note='A player left, so everyone is back in the room.';}
            return true;
        }
        if(message.k==='seat'&&phase==='room'&&within(message.to,4)&&message.to!==seat){
            // A taken seat swaps with whoever is in it.
            seats[seat]=seats[message.to];seats[message.to]=id;return true;
        }
        if(message.k==='start'&&host&&phase==='room'&&ownersOf(seats)){state.note='';toSelect();return true;}
        if(message.k==='room'&&host&&['select','stage'].includes(phase)){state.phase='room';return true;}
        if(message.k==='cursor'&&phase==='select'&&Number.isInteger(message.i)&&state.cursors[id]!==message.i){state.cursors[id]=message.i;return true;}
        if(message.k==='pick'&&phase==='select'&&roster.includes(message.id)){
            const slot=slots(id).find(at=>picks[at]===null);
            // A team needs two different fighters.
            if(slot===undefined||picks[slot^1]===message.id)return false;
            picks[slot]=message.id;
            if(picks.every(Boolean))state.phase='stage';
            return true;
        }
        if(message.k==='unpick'&&['select','stage'].includes(phase)){
            const slot=slots(id).findLast(at=>picks[at]!==null);
            if(slot===undefined)return false;
            picks[slot]=null;state.phase='select';return true;
        }
        if(message.k==='stage'&&host&&phase==='stage'&&within(message.i,stages)&&within(message.time,times)){
            if(state.stage===message.i&&state.time===message.time)return false;
            state.stage=message.i;state.time=message.time;return true;
        }
        if(message.k==='go'&&host&&phase==='stage'){fight();return true;}
        if(message.k==='again'&&phase==='fight'&&message.n===state.match){
            if(message.want==='lobby'){toSelect();return true;}
            if(message.want!=='rematch'||state.votes[id])return false;
            state.votes[id]=true;
            if(people().every(player=>state.votes[player]))fight();
            return true;
        }
        return false;
    }
    return {state,apply,people,slots};
}
