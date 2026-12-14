import {createMatch, activeWindow, boxes, HZ} from './engine.mjs';
import {visualPose} from './render.mjs';
import {withMediumNormals} from './medium-normals.mjs';

export const SESSION_LIMIT = 18000;
const format = 'hvl-gameplay-session';
const version = '004-combat-refinement';
const copy = structuredClone;

function snapshot(state) {
    const {events, stage, fighters, ...rest} = state;
    return copy({...rest, fighters: fighters.map(({spec, ...fighter}) => fighter)});
}
export function simulationChecksum(state){
    let hash=2166136261;
    const json=JSON.stringify(state);
    for(let index=0;index<json.length;index++)hash=Math.imul(hash^json.charCodeAt(index),16777619);
    return (hash>>>0).toString(16).padStart(8,'0');
}

export function startSession(project, settings, state) {
    return {
        format, schemaVersion: 1, engineVersion: version, simulationHz: HZ,
        startedAt: new Date().toISOString(), projectVersion:project.schemaVersion??0,settings: copy(settings), project: copy(project),
        initial: snapshot(state), ticks: [], markers: [], runtime: [], sprites: [], frameRate: [],
    };
}

function pose(actor) {
    const animation=actor.reaction?.clip??actor.state;
    const sample = visualPose(actor.spec,animation,actor.reaction?.age??actor.age,actor.facing).sample;
    const move = actor.spec.moves[actor.state];
    const phase = !move ? null : actor.age < move.startup ? 'startup' :
        activeWindow(move,actor.age)>=0 ? 'active' :
            actor.age < move.startup + move.active ? 'between-active-windows' : 'recovery';
    return {
        animation, frame: actor.spec.trainingRig?(phase==='startup'?0:phase==='active'?1:phase==='recovery'?2:0):
            sample?.index ?? null, age: actor.age,
        phase, timing: move ? {startup: move.startup, active: move.active, recovery: move.recovery} : null,
        boxes: boxes(actor),
    };
}

export function recordTick(session, match, inputs, trace) {
    const last = session.ticks.at(-1);
    const previous = last?.state ?? session.initial;
    const state = snapshot(match.state);
    if (state.tick === previous.tick || session.ticks.length >= SESSION_LIMIT) return;
    const poses = match.state.fighters.map(pose);
    const events = trace.slice();
    for (const [side, actor] of state.fighters.entries()) {
        const before = previous.fighters[side];
        const previousPose = last?.poses[side] ?? pose({...before,spec:match.state.fighters[side].spec});
        if (previousPose.animation !== poses[side].animation || previousPose.frame !== poses[side].frame) {
            events.push({kind:'animation-frame',side,
                from:{animation:previousPose.animation,frame:previousPose.frame},
                to:{animation:poses[side].animation,frame:poses[side].frame}});
        }
        const restarted = events.some(event => event.kind === 'action' && event.side === side);
        if (before.state !== actor.state || before.age > actor.age || restarted) {
            events.push({kind: 'transition', side, from: before.state, to: actor.state});
            const move = match.state.fighters[side].spec.moves[before.state];
            if (move && !before.hit && !events.some(event => event.kind === 'contact' &&
                event.source === 'fighter' && event.side === side && event.outcome && event.move === before.state)) {
                events.push({kind: 'miss', side, move: before.state,
                    reason: before.age >= move.startup + move.active + move.recovery ? 'completed' : 'interrupted'});
            }
        }
    }
    session.ticks.push({tick: state.tick, inputs: copy(inputs), poses, events,checksum:simulationChecksum(state),
        effects: copy(match.state.events), state});
}

export function replaySession(session) {
    if (session?.format !== format || session.schemaVersion !== 1 || ![version,'003-foundation'].includes(session.engineVersion) ||
        session.simulationHz !== HZ || !Array.isArray(session.ticks) || session.ticks.length > SESSION_LIMIT ||
        session.initial?.fighters?.length !== 2) throw Error('Unsupported gameplay session');
    const match = createMatch(session.project, session.settings);
    const initial = copy(session.initial);
    const specs=match.state.fighters.map((actor,i)=>{
        const team=initial.teams?.[i];
        return withMediumNormals(session.project).characters.find(spec=>spec.id===team?.rosterIds[team.activeIndex])??actor.spec;
    });
    Object.assign(match.state, initial, {fighters: initial.fighters.map((actor, i) => ({...actor, spec: specs[i]}))});
    let index = 0;
    return {
        match,
        get done() { return index === session.ticks.length; },
        step() {
            if (this.done) return;
            const entry = session.ticks[index];
            if (!Array.isArray(entry?.inputs) || entry.inputs.length !== 2 ||
                entry.tick !== match.state.tick + 1) throw Error('Invalid input at replay step ' + (index + 1));
            match.step(...entry.inputs);
            const actual=snapshot(match.state);
            if ((entry.checksum!==undefined&&simulationChecksum(actual)!==entry.checksum)||
                JSON.stringify(actual) !== JSON.stringify(entry.state)) {
                throw Error('Replay diverged at simulation tick ' + entry.tick);
            }
            index++;
        },
    };
}
