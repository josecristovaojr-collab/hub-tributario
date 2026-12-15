const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const url='https://hub.test/', db={}, ids={a:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',b:'bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'};
let refresh=0,out=0,recover=0,reset=0;
async function route(r){
 const req=r.request(),u=new URL(req.url()),path=u.pathname;
 if(u.origin==='https://hub.test'){
  const f=path==='/'?'index.html':path.slice(1);
  if(!/^(?:data\/)?[\w.-]+$/.test(f)||!fs.existsSync(f))return r.abort();
  return r.fulfill({path:f});
 }
 if(u.origin!=='https://grsmudtltnwykofdrhbv.supabase.co')return r.abort();
 const json=(v,status=200)=>r.fulfill({json:v,status,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET, POST, PATCH, PUT, OPTIONS'}});
 if(req.method()==='OPTIONS')return json({});
 const data=req.postDataJSON()||{}, token=req.headers().authorization?.split(' ')[1];
 if(path.endsWith('/token')){
  if(data.refresh_token) refresh++;
  const t=data.email?.[0]||data.refresh_token;
  return json({user:{id:ids[t]},access_token:t,refresh_token:t,expires_in:data.refresh_token?3600:1});
 }
 if(path.endsWith('/recover')){recover++;return json({})}
 if(path.endsWith('/logout')){out++;return r.fulfill({status:204,headers:{'access-control-allow-origin':'*'}})}
 if(path.endsWith('/user')&&req.method()==='PUT'){reset++;return json({})}
 if(!ids[token])return json({},401);
 if(path.endsWith('/user'))return json({id:ids[token],email:token+'@example.invalid'});
 if(path.endsWith('/hub_e_administrador'))return json(token==='a');
 if(path.endsWith('/hub_configuracoes'))return json([]);
 assert.equal(data.usuario||u.searchParams.get('usuario').slice(3),ids[token]);
 if(req.method()==='PATCH'&&u.searchParams.get('revisao')!=='eq.'+db[token].revisao)return json([]);
 if(req.method()!=='GET')db[token]=data;
 return json(db[token]?[db[token]]:[]);
}
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 try{
 const errors=[];
 async function page(){
  const p=await b.newPage();p.setDefaultTimeout(10000);await p.route('**/*',route);
  p.on('dialog',d=>d.accept());p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
  await p.goto(url);await p.waitForSelector('#configurar-hub');return p;
 }
 const open=async p=>{await p.click('#configurar-hub');await p.getByText('Conta e sincronização',{exact:true}).click()};
 async function login(p,t){await open(p);await p.fill('#conta-form [name=email]',t+'@example.invalid');await p.fill('#conta-form [name=senha]','dummy-local-test');
 await Promise.all([p.waitForEvent('load'),p.click('#conta-form [type=submit]')]);await p.waitForSelector('#configurar-hub');await open(p);await p.waitForFunction(t=>document.querySelector('#conta-identidade').innerText.includes(t+'@'),t)}
 async function task(p,label){await p.fill('#criacao-rapida [name=titulo]',label);await p.click('#criacao-rapida [type=submit]')}
 const p=await page();await task(p,'VISITANTE');await login(p,'a');
 await p.waitForSelector('#conta-legado');
 assert.equal(await p.locator('[draggable=true]').count(),0);
 await p.keyboard.press('Escape');await task(p,'PRIVADO-A');await p.click('#configurar-hub');await p.click('#conta-enviar');await p.getByText(/Envio confirmado/).waitFor();
 assert(!JSON.stringify(db).includes('VISITANTE'));console.log('login, renovação, conta e envio isolado OK');
 const q=await page();await login(q,'a');
 await Promise.all([q.waitForEvent('load'),q.click('#conta-baixar')]);await q.waitForSelector('[draggable=true]');assert((await q.innerText('body')).includes('PRIVADO-A'));
 await open(q);await q.click('#conta-enviar');await q.getByText(/Envio confirmado/).waitFor();await p.click('#conta-enviar');await p.getByText(/Conflito de versões/).waitFor();
 assert.equal(db.a.revisao,2);
 await Promise.all([q.waitForEvent('load'),q.click('#conta-restaurar')]);await q.waitForSelector('#configurar-hub');assert.equal(await q.locator('[draggable=true]').count(),0);
 console.log('segundo dispositivo, conflito e restauração OK');
 await Promise.all([p.waitForEvent('load'),p.click('#conta-sair')]);await p.waitForSelector('#configurar-hub');assert((await p.innerText('body')).includes('VISITANTE'));
 await login(p,'b');assert.equal(await p.locator('[draggable=true]').count(),0);assert(await p.locator('#admin-controles').isHidden());
 await p.keyboard.press('Escape');await task(p,'PRIVADO-B');await p.click('#configurar-hub');await p.click('#conta-enviar');await p.getByText(/Envio confirmado/).waitFor();assert(!JSON.stringify(db.b).includes('PRIVADO-A'));
 console.log('logout e troca de conta OK');
 const z=await page();await open(z);await z.fill('#conta-form [name=email]','a@example.invalid');await z.click('#conta-recuperar');await z.getByText(/Se a conta existir/).waitFor();
 await z.goto(url+'?redefinir#type=recovery&access_token=a');await z.fill('[aria-label="Nova senha"]','dummy-local-test');await z.getByText('Definir nova senha').click();await z.getByText(/Senha atualizada/).waitFor();
 assert(reset&&out&&refresh&&recover);assert.deepEqual(errors,[]);console.log('recuperação simulada OK');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
