// Replay files: a finished match's recorded inputs, saved from the results
// screen and played back from The Lab, here or on a friend's computer. The
// fight is rebuilt from the inputs, so a file is small (gzip JSON) but only
// plays back the same on the same version of the game; `print` says which.
export const REPLAY_KIND='myths-mayhem-replay';
export const REPLAY_EXTENSION='.mmreplay';

export function replayRecord({tapes,settings,print,date=new Date()}){
    return {kind:REPLAY_KIND,version:1,print,saved:date.toISOString(),settings,
        tapes:tapes.filter(tape=>tape?.length)};
}
export function replayFileName(settings,date=new Date()){
    const who=(settings?.teams??settings?.ids?.map(id=>[id])??[]).map(side=>side.join('+')).join('-vs-')||'match';
    const stamp=date.toISOString().slice(0,16).replace(/[:T]/g,'-');
    return 'replay-'+who+'-'+stamp+REPLAY_EXTENSION;
}
export async function packReplay(record){
    const bytes=new TextEncoder().encode(JSON.stringify(record));
    const packed=await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
    return new Blob([packed],{type:'application/octet-stream'});
}
// Reads a file (or Blob) back; throws a message fit to show the player.
export async function unpackReplay(blob){
    let record;
    try{
        const text=await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).text();
        record=JSON.parse(text);
    }catch{throw Error('That file isn\'t a Fractured Plains replay.');}
    if(record?.kind!==REPLAY_KIND||!Array.isArray(record.tapes)||!record.tapes.length||!record.settings?.ids)
        throw Error('That file isn\'t a Fractured Plains replay.');
    return record;
}
