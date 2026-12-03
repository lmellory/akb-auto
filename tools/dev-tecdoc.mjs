import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { createTecdocService } from '../server/tecdoc.mjs';
const key = process.env.TECDOC_API_KEY || (existsSync('../../tmp/tecdoc-key.txt') ? readFileSync('../../tmp/tecdoc-key.txt','utf8').trim() : '');
if (!key) { console.error('Set TECDOC_API_KEY in the server environment before running dev:api.'); process.exit(1); }
const service = createTecdocService({apiKey:key});
createServer(async(req,res)=>{
  if (!req.url.startsWith('/api/tecdoc?')) {res.writeHead(404);res.end();return;}
  const response = await service(new Request('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers}),{ip:req.socket.remoteAddress});
  res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());
}).listen(8770,'127.0.0.1',()=>console.log('Local TecDoc API: http://127.0.0.1:8770'));
