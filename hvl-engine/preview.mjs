import http from 'node:http';
import * as fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const league=process.env.HVL_RANKED_DB?
    (await import('../ranked/server.mjs')).leagueAPI(process.env.HVL_RANKED_DB,process.env.HVL_ORIGIN):null;
const mime={'.html':'text/html','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.ogg':'audio/ogg','.mp3':'audio/mpeg','.ttf':'font/ttf','.json':'application/json','.md':'text/markdown'};
http.createServer(async(req,res)=>{
    if(league&&req.url==='/ranked')return league(req,res);
    try{
        const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
        const file=path.resolve(root,'.'+(name.endsWith('/')?name+'index.html':name));
        const relative=path.relative(root,file);
        if(relative.startsWith('..')||path.isAbsolute(relative))return res.writeHead(403).end();
        const body=await fs.readFile(file);
        res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream','Cache-Control':'no-store'}).end(body);
    }catch{res.writeHead(404).end('Not found');}
}).listen(Number(process.env.HVL_PORT??8080),'127.0.0.1',function(){
    const url='http://127.0.0.1:'+this.address().port;
    console.log('HVL ready at '+url);
    console.log('Browser tests at '+url+'/tests/web/\nPress Ctrl+C to stop.');
});
