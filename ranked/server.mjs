import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {createLeague} from './league.mjs';
import {pathToFileURL} from 'node:url';

export function leagueAPI(file,origin){
    const project=JSON.parse(readFileSync(new URL('../hvl-engine/project.json',import.meta.url)));
    const league=createLeague(project,file);
    const timer=setInterval(league.sweep,1000);timer.unref();
    const limits=new Map();
    async function handle(req,res){
        const reply=(code,value)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
        if(req.headers.origin&&origin&&req.headers.origin!==origin)return reply(403,{error:'Origin not allowed'});
        if(origin)res.setHeader('Access-Control-Allow-Origin',origin);
        if(req.method==='OPTIONS'){
            res.setHeader('Access-Control-Allow-Methods','POST');
            res.setHeader('Access-Control-Allow-Headers','Content-Type');
            res.setHeader('Access-Control-Max-Age','600');
            res.writeHead(204);res.end();return;
        }
        if(req.method!=='POST'||req.headers['content-type']!=='application/json')return reply(400,{error:'JSON required'});
        try{
            let data='';
            for await(const part of req){data+=part;if(data.length>24576)return reply(413,{error:'Request too large'});}
            const body=JSON.parse(data);
            if(!['join','board','poll','tick','leave'].includes(body?.action))throw Error('Invalid request');
            if(body.action==='join'){
                const addr=req.socket.remoteAddress,t=Date.now();
                for(const [ip,entry] of limits)if(t-entry.time>60000)limits.delete(ip);
                if(!limits.has(addr))limits.set(addr,{time:t,count:0});
                if(++limits.get(addr).count>30)return reply(429,{error:'Try again in a minute'});
            }
            reply(200,league.request(body));
        }catch(e){reply(400,{error:e.code||e instanceof SyntaxError?'Invalid league request':e.message});}
    }
    handle.close=()=>{clearInterval(timer);league.close();};
    return handle;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
    const {HVL_ORIGIN,HVL_RANKED_DB,PORT='8310',HOST='127.0.0.1'}=process.env;
    if(!HVL_ORIGIN||!HVL_RANKED_DB)throw Error('Set HVL_ORIGIN and HVL_RANKED_DB first');
    const api=leagueAPI(HVL_RANKED_DB,HVL_ORIGIN);
    createServer((req,res)=>{
        if(req.url==='/ranked')return api(req,res);
        res.writeHead(404);res.end();
    }).listen(Number(PORT),HOST,()=>console.log('League ready on port '+PORT));
}
