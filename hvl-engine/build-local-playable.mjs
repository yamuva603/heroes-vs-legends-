import {mkdir,copyFile,writeFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.dirname(fileURLToPath(import.meta.url));
const workspace=path.resolve(root,'..','..');
const outputs=path.join(workspace,'outputs');
await mkdir(outputs,{recursive:true});

const run=(script,args)=>{
  const result=spawnSync(process.execPath,[path.join(root,script),...args],{cwd:root,encoding:'utf8'});
  if(result.status!==0){process.stderr.write(result.stdout||'');process.stderr.write(result.stderr||'');process.exit(result.status??1);}
  process.stdout.write(result.stdout||'');
};

run('pack-offline.mjs',[path.join(outputs,'HVL-Latest-Play.html')]);
run('pack-character.mjs',['astrid',path.join(outputs,'HVL-Astrid-Portable.json')]);
await writeFile(path.join(outputs,'HVL-Latest-Play.txt'),
  'Open HVL-Latest-Play.html in a browser to play the latest offline build.\n');
console.log('Local playable build: '+path.join(outputs,'HVL-Latest-Play.html'));
