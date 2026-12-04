import test from 'node:test';
import assert from 'node:assert/strict';
import {createGoogleAuthService,signSession} from '../server/auth.mjs';
import {createProfileService} from '../server/profile.mjs';
import {createTelegramRoleStore} from '../server/telegramRoles.mjs';

const cookie=`akb_session=${signSession({sub:'audit-user',jti:'1234567890abcdef12345678',exp:Date.now()+60000},'local-secret')}`;
const config={sessionSecret:'local-secret',kvUrl:'https://redis.test',kvToken:'test',fetchImpl:async()=>new Response('down',{status:502})};
test('session and profile return temporary failure when revocation storage cannot be checked',async()=>{
  const response=await createGoogleAuthService(config)(new Request('https://akb-auto.vercel.app/api/auth/google?action=session',{headers:{cookie}}));
  assert.equal(response.status,503);
  const profile=await createProfileService(config)(new Request('https://akb-auto.vercel.app/api/profile',{headers:{cookie}}));
  assert.equal(profile.status,503);
});
test('logout cannot claim success when Redis rejects or misreports the revocation write',async()=>{
  for(const fetchImpl of [config.fetchImpl,async()=>Response.json({error:'failed'}),async()=>Response.json({result:null})]){
    const response=await createGoogleAuthService({...config,fetchImpl})(new Request('https://akb-auto.vercel.app/api/auth/google?action=logout',{method:'POST',headers:{cookie}}));
    assert.equal(response.status,503);
    assert.ok(!response.headers.get('set-cookie')?.includes('akb_session='));
  }
});
test('one Telegram invitation grants a role to at most one concurrent recipient',async()=>{
  const db=new Map([['akb:tg:invite:abcdef123456',JSON.stringify({role:'seller',createdBy:'100'})]]);
  const fetchImpl=async(url,init={})=>{
    const p=new URL(url);
    if(p.pathname.startsWith('/get/'))return Response.json({result:db.get(decodeURIComponent(p.pathname.slice(5)))??null});
    const cmd=JSON.parse(init.body);
    if(cmd[0]==='GETDEL'){const val=db.get(cmd[1])??null;db.delete(cmd[1]);return Response.json({result:val});}
    if(cmd[0]==='DEL'){return Response.json({result:db.delete(cmd[1])?1:0});}
    if(cmd[0]==='EVAL'){
      const raw=db.get(cmd[3]);const ver=raw?JSON.parse(raw).version:0;
      if(ver!==Number(cmd[4]))return Response.json({result:['CONFLICT',raw||'']});
      db.set(cmd[3],cmd[5]);return Response.json({result:['OK',String(ver+1)]});
    }
    return Response.json({error:'unexpected'});
  };
  const store=createTelegramRoleStore({kvUrl:'https://redis.test',kvToken:'test',ownerId:'100',fetchImpl});
  const results=await Promise.all([111,222].map(id=>store.consumeInvite({code:'abcdef123456',user:{id,first_name:'Test'}})));
  assert.equal(results.filter(r=>r.ok).length,1);
});
