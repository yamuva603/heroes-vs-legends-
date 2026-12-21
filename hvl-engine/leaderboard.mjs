// Browser-local history only. Never exchange these figures with peers.
const key=id=>'hvl.online.record.v1.'+id;
function read(id,storage){
    const row={win:0,loss:0,draw:0};
    try{
        const saved=JSON.parse((storage??localStorage).getItem(key(id)));
        for(const field of Object.keys(row)){
            if(Number.isSafeInteger(saved?.[field])&&saved[field]>=0)row[field]=saved[field];
        }
    }catch{} // A blocked storage API should never interrupt a fight.
    return row;
}

export function recordOnline(id,result,storage){
    if(!id||!['win','loss','draw'].includes(result))return false;
    try{
        const row=read(id,storage);
        row[result]++;
        (storage??localStorage).setItem(key(id),JSON.stringify(row));
        return true;
    }catch{return false;}
}

export function onlineRecords(roster,storage){
    return roster.map(({id,name})=>{
        const row=read(id,storage);
        const total=row.win+row.loss+row.draw;
        return {name,...row,total,rate:total?row.win/total:0};
    }).sort((a,b)=>b.win-a.win||b.rate-a.rate||b.total-a.total||a.name.localeCompare(b.name));
}
