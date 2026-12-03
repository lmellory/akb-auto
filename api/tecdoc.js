import { createTecdocService } from '../server/tecdoc.mjs';
const service = createTecdocService({apiKey:process.env.TECDOC_API_KEY});
export default async function handler(req, res) {
  const host = req.headers.host || 'akb-auto.vercel.app';
  const request = new Request('https://' + host + req.url, {method:req.method,headers:req.headers});
  const response = await service(request,{ip:String(req.headers['x-vercel-forwarded-for'] || req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim()});
  res.statusCode = response.status;
  response.headers.forEach((v,k)=>res.setHeader(k,v));
  res.end(await response.text());
}
