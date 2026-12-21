const { PGlite } = require('@electric-sql/pglite');
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const Core = require('../src/js/core');
const read = f => fs.readFileSync(path.join(__dirname,f),'utf8');
const u1='11111111-1111-4111-8111-111111111111', u2='22222222-2222-4222-8222-222222222222';
const w1='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', w2='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
(async () => {
 const db=new PGlite();
 try {
  await db.exec(read('schema.fixture.sql'));
  await db.exec(`insert into auth.users values ('${u1}'),('${u2}');
    insert into public.workspaces(id,owner_id) values ('${w1}','${u1}'),('${w2}','${u2}');
    insert into public.workspace_members values ('${w1}','${u1}','owner'),('${w2}','${u2}','owner');`);
  await db.exec(read('../sql/atualizacao_3.2.sql'));
  // Um usuário real normalmente recebe este claim pelo JWT verificado.
  const asUser=async id=>{ await db.exec('reset role'); await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]); await db.exec('set role authenticated'); };
  const load=async w => (await db.query('select public.finance_load($1) as result',[w])).rows[0].result;
  const save=async (w,rev,d) => Number((await db.query('select public.finance_save($1,$2,$3::jsonb) as result',[w,rev,JSON.stringify(d)])).rows[0].result);
  await asUser(u1);
  assert.equal((await load(w1)).revision,0);
  assert.equal(await load(w2),null);
  const d=Core.seed(), c=d.categories.find(x=>x.name==='Mercado');
  d.accounts.push({id:'a2',name:'Carteira',opening:1000});
  Core.upsertTx(d,{id:'t1',type:'expense',description:'Mercado',cents:1500,date:'2026-12-20',accountId:'a1',categoryId:c.id,notes:''});
  Core.upsertTx(d,{id:'t2',type:'transfer',description:'',cents:1000,date:'2026-12-20',accountId:'a1',toAccountId:'a2',notes:''});
  assert.equal(await save(w1,0,d),1);
  let r=await load(w1);
  assert.equal(Core.total(r.data),Core.total(d)); assert.equal(r.data.transactions.length,2);
  assert.equal(r.revision,1); Core.parseBackup(JSON.stringify(r.data));
  await assert.rejects(save(w1,0,d),/FINANCE_CONFLICT/);
  await assert.rejects(save(w2,0,d),/FINANCE_FORBIDDEN/);
  await assert.rejects(db.query("insert into public.accounts values ($1,'hack','x',0)",[w1]),/permission denied/);
  const invalid=structuredClone(d); invalid.transactions[1].toAccountId='missing';
  await assert.rejects(save(w1,1,invalid),/foreign key constraint/);
  assert.deepEqual(await load(w1),r); // a falha não perde registros nem revisões.
  await asUser(u2);
  assert.equal(await load(w1),null);
  await assert.rejects(save(w1,1,d),/FINANCE_FORBIDDEN/);
  assert.equal((await load(w2)).data.transactions.length,0);
  await db.exec('reset role; set role anon');
  await assert.rejects(load(w1),/permission denied/);
  await assert.rejects(save(w1,1,d),/permission denied/);
  await db.exec('reset role');
  await db.exec(read('../sql/atualizacao_3.2.sql')); // a migração pode ser repetida
  await asUser(u1);
  assert.deepEqual(await load(w1),r);
  console.log('PostgreSQL local: migração, revisão, RLS, isolamento, permissões, integridade e rollback OK.');
 } finally {await db.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
