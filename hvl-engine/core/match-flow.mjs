// Match flow: best-of-N rounds and the Arcade ladder, layered above
// createMatch. DOM-free and deterministic: every round is a fresh
// createMatch with the same settings, so the engine keeps its single-round
// semantics ('fight' -> 'finish') and existing tests are untouched.
import {createMatch,HZ} from './engine.mjs';
import {carryMinds} from './cpu-mind.mjs';

export const ROUND_CALL_TICKS=Math.round(HZ*.9);     // the part of the intro that reads "ROUND n"
export const COUNT_BEAT_TICKS=Math.round(HZ*.6);     // each of 3, 2, 1
export const FIGHT_CALL_TICKS=Math.round(HZ*.6);     // "FIGHT!"
// "ROUND n", a 3-2-1 count, then "FIGHT!"; inputs are ignored throughout.
export const ROUND_INTRO_TICKS=ROUND_CALL_TICKS+3*COUNT_BEAT_TICKS+FIGHT_CALL_TICKS;
export const ROUND_OUTRO_TICKS=Math.round(HZ*2.2);   // K.O. / TIME banner held before the next round
// Once the banner has been up this long, a button press cuts the rest short.
export const OUTRO_SKIP_AFTER=Math.round(HZ*.75);
const OUTRO_SKIP_LEFT=Math.round(HZ*.15);

// The next round's settings: the same, plus what a CPU has learned so far.
const nextSettings=(settings,match)=>{
    const minds=carryMinds(match.state.minds);
    return minds?{...settings,minds}:settings;
};
// Training (and the combat lab) stay one endless round.
export const usesRounds=settings=>!settings?.training?.enabled;

// flow.phase: 'intro' -> 'fight' -> 'outro' -> ('intro' next round | 'over').
// flow.step(p1,p2) returns true only when the live round advanced a tick, so
// callers read match.state.events just for those ticks.
export function createMatchFlow(project,settings,options={}){
    const rounds=options.rounds??usesRounds(settings);
    const rules=project.rules??{};
    const roundsToWin=Math.max(1,options.roundsToWin??rules.roundsToWin??2);
    // Draws award no round, so cap the match: once this many rounds are
    // played the leader wins, or the match itself is a draw.
    const maxRounds=Math.max(roundsToWin*2-1,options.maxRounds??roundsToWin*2+1);
    const introTicks=options.introTicks??ROUND_INTRO_TICKS;
    const outroTicks=options.outroTicks??ROUND_OUTRO_TICKS;
    const make=options.createMatch??createMatch;
    const flow={
        rounds,roundsToWin,maxRounds,round:1,wins:[0,0],results:[],tick:0,
        phase:rounds&&introTicks>0?'intro':'fight',timer:rounds?introTicks:0,winner:null,
        match:make(project,settings),
    };
    flow.isFinalRound=()=>flow.round>=maxRounds||flow.wins.every(count=>count===roundsToWin-1);
    flow.label=()=>flow.isFinalRound()&&flow.round>1?'FINAL ROUND':'ROUND '+flow.round;
    // What the renderer needs: round pips and the intro call.
    flow.view=()=>!rounds?null:{
        round:flow.round,wins:[...flow.wins],roundsToWin,label:flow.label(),phase:flow.phase,
        intro:flow.phase==='intro'?{elapsed:introTicks-flow.timer,total:introTicks,call:Math.min(ROUND_CALL_TICKS,introTicks),
            // A shortened intro (tests, options) skips the count.
            beat:introTicks>=ROUND_INTRO_TICKS?COUNT_BEAT_TICKS:0}:null,
    };
    // A player's press during the K.O. / TIME banner: move on almost at once.
    flow.skip=()=>{
        if(flow.phase!=='outro'||outroTicks-flow.timer<Math.min(OUTRO_SKIP_AFTER,outroTicks))return false;
        flow.timer=Math.min(flow.timer,OUTRO_SKIP_LEFT);return true;
    };
    flow.step=(first,second)=>{
        if(flow.phase==='over')return false;
        flow.tick++;
        if(flow.phase==='intro'){
            if(--flow.timer<=0)flow.phase='fight';
            return false;
        }
        if(flow.phase==='outro'){
            if(--flow.timer<=0)nextRound();
            return false;
        }
        flow.match.step(first,second);
        if(rounds&&flow.match.state.phase!=='fight')endRound();
        return true;
    };
    function endRound(){
        const state=flow.match.state,winner=state.winner;
        const knockout=state.fighters.some(fighter=>fighter.life<=0);
        flow.results.push({round:flow.round,winner,finish:winner===null?'draw':knockout?'ko':'time',tick:state.tick});
        if(winner!==null)flow.wins[winner]++;
        flow.phase='outro';flow.timer=outroTicks;
        if(outroTicks<=0)nextRound();
    }
    function nextRound(){
        const champion=flow.wins.findIndex(count=>count>=roundsToWin);
        if(champion>=0||flow.round>=maxRounds){
            flow.phase='over';
            flow.winner=champion>=0?champion:flow.wins[0]===flow.wins[1]?null:flow.wins[0]>flow.wins[1]?0:1;
            return;
        }
        flow.round++;
        flow.match=make(project,nextSettings(settings,flow.match));
        flow.phase=introTicks>0?'intro':'fight';flow.timer=introTicks;
    }
    return flow;
}

// What the intro shows at its current tick: the round label, a count
// number or FIGHT!, with how far into that call it is (for animation).
export function introCall(intro,label){
    const {elapsed,total,call,beat=0}=intro;
    if(elapsed<call)return {kind:'label',text:label,local:elapsed,span:call};
    const counted=elapsed-call;
    if(beat&&counted<beat*3){
        const n=Math.floor(counted/beat);
        return {kind:'count',text:String(3-n),local:counted-n*beat,span:beat};
    }
    const start=call+beat*3;
    return {kind:'fight',text:'FIGHT!',local:elapsed-start,span:Math.max(1,total-start)};
}

// ---- Arcade ladder ----------------------------------------------------
export const LADDER_LEVELS=['easy','normal','normal','hard'];

// Small deterministic PRNG so one run's order is fixed and testable.
function mulberry32(seed){
    let a=seed>>>0;
    return ()=>{
        a=(a+0x6d2b79f5)>>>0;
        let t=a;
        t=Math.imul(t^(t>>>15),t|1);
        t^=t+Math.imul(t^(t>>>7),t|61);
        return ((t^(t>>>14))>>>0)/4294967296;
    };
}

// The player's opponents: every other roster fighter once, in a shuffled
// order fixed by the seed, with the CPU level rising stage by stage.
export function arcadeLadder(player,roster,seed=1,levels=LADDER_LEVELS){
    const rivals=roster.filter(id=>id!==player);
    const random=mulberry32(seed);
    for(let i=rivals.length-1;i>0;i--){
        const j=Math.floor(random()*(i+1));
        [rivals[i],rivals[j]]=[rivals[j],rivals[i]];
    }
    return rivals.map((id,index)=>({stage:index+1,id,cpuLevel:levels[Math.min(index,levels.length-1)]??'normal'}));
}

// Run state for one Arcade attempt; the app shows the screens around it.
export function createArcadeRun(player,roster,seed=1){
    const ladder=arcadeLadder(player,roster,seed);
    const run={player,seed,ladder,index:0,continues:0,cleared:false};
    run.current=()=>ladder[run.index]??null;
    // Record a finished fight: 'next' (another opponent), 'champion' or 'continue'.
    run.result=winner=>{
        if(winner!==0)return 'continue';
        run.index++;
        if(run.index>=ladder.length){run.cleared=true;return 'champion';}
        return 'next';
    };
    run.retry=()=>{run.continues++;return run.current();};
    return run;
}

// Plays a finished match back from each round's recorded inputs (`tapes`,
// one array of [p1,p2] inputs per round). Every round is a fresh match with
// the same settings, so the same inputs play the same fight, CPU included.
// A round holds on its last frame for `hold` ticks before the next begins.
// Shaped like a diagnostics replay: {match, done, step()}.
export function createMatchReplay(tapes,project,settings,{hold=HZ,make=createMatch}={}){
    const rounds=tapes.filter(tape=>tape?.length);
    let round=0,index=0,wait=0;
    const replay={watch:true,project,match:make(project,settings),
        get round(){return round+1;},
        get done(){return round>=rounds.length;},
        step(){
            if(replay.done)return;
            const tape=rounds[round];
            if(index<tape.length){
                replay.match.step(...structuredClone(tape[index++]));
                if(index===tape.length)wait=hold;
                return;
            }
            replay.match.state.events=[];
            if(wait-->0)return;
            round++;index=0;
            if(!replay.done)replay.match=make(project,nextSettings(settings,replay.match));
        }};
    return replay;
}
