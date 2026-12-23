// "A new version is ready": the publish workflow stamps the page with the
// version it was built from (<meta name="game-version">) and writes the newest
// one to version.json. An open page checks that file now and then; when they
// differ, the menus show a button that fetches the new files and reloads.
// Local copies and the offline build carry no stamp, so they never check.
export const CHECK_EVERY=5*60*1000;
const MIN_GAP=30*1000;

export function createVersionWatch({current,latest,onNew,now=()=>Date.now()}){
    let last=-Infinity,found=false;
    return {
        get found(){return found;},
        // Looks at most twice a minute, and never again once a new version is known.
        async check(){
            if(!current||found||now()-last<MIN_GAP)return found;
            last=now();
            let version;
            try{version=await latest();}catch{return false;} // offline: try again later
            if(typeof version==='string'&&version&&version!==current&&!found){found=true;onNew(version);}
            return found;
        },
    };
}
export const stampedVersion=doc=>doc.querySelector('meta[name="game-version"]')?.content??'';
export async function fetchVersion(){
    const response=await fetch('./version.json?t='+Date.now(),{cache:'no-store'});
    if(!response.ok)throw Error('No version file');
    return (await response.json()).version;
}
// Browsers may keep the old modules for ten minutes, so a plain reload can mix
// old and new files: fetch every code file afresh first, then reload.
export async function refreshGame(win=window){
    const own=win.performance.getEntriesByType('resource').map(entry=>entry.name)
        .filter(url=>url.startsWith(win.location.origin)&&/\.(mjs|css|json)$/.test(url.split('?')[0])&&!url.includes('version.json'));
    const page=win.location.origin+win.location.pathname;
    await Promise.race([
        Promise.allSettled([page,...new Set(own)].map(url=>win.fetch(url,{cache:'reload'}))),
        new Promise(resolve=>setTimeout(resolve,8000)),
    ]);
    win.location.reload();
}
export function watchVersion({doc=document,win=window}={}){
    const current=stampedVersion(doc);
    if(!current)return null;
    const watch=createVersionWatch({current,latest:fetchVersion,onNew(){
        // style.css shows it over the menus only, never during a fight.
        const button=doc.createElement('button');button.className='update-note';button.type='button';
        const text=doc.createElement('b'),detail=doc.createElement('span');
        text.textContent='New version ready';detail.textContent='Click to update';
        button.append(text,detail);
        button.onclick=()=>{button.disabled=true;detail.textContent='Updating…';void refreshGame(win);};
        doc.body.append(button);
    }});
    const check=()=>{if(!doc.hidden)void watch.check();};
    setInterval(check,CHECK_EVERY);
    doc.addEventListener('visibilitychange',check);
    setTimeout(check,4000);
    return watch;
}
