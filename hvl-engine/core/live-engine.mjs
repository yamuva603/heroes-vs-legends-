// Browser entry only. Studio validation, replays and the simulation still
// use the unmodified engine after startup.
import {validate as check} from './engine.mjs';
import {upgradeStockArt} from './stock-roster.mjs';
export * from './engine.mjs';

let bundled,starting=true;
export function validate(project,...args){
    if(!starting)return check(project,...args);
    if(!bundled){
        bundled=check(project,...args);
        // The initial save is read synchronously after the shipped project.
        // Expire the migration even when a malformed save never reaches us.
        queueMicrotask(()=>{starting=false;bundled=null});
        return bundled;
    }
    starting=false;
    return check(upgradeStockArt(project,bundled),...args);
}
