// Only the offline roster's display copies have this flag.
const atRest=a=>a.spec.steadyGuard&&a.state==='idle'&&a.y>=0&&!a.reaction&&!a.turn;
export function steadyFx(fx){
    return {...fx,squash:(actor,view)=>atRest(actor)?view:fx.squash(actor,view)};
}
export function steadyMotion(motion){
    return {...motion,solve(side,actor,...args){
        // Keep gait and contact history current for the next action.
        const bend=motion.solve(side,actor,...args);
        return atRest(actor)?null:bend;
    }};
}
