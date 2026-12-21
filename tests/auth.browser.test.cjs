// Teste de navegador com um Supabase simulado; não usa contas nem dados reais.
// Requer Node.js, Playwright e Chromium instalados.
const { chromium } = require('playwright');
const { createServer } = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const ids = {
  'rafa@example.test': '11111111-1111-4111-8111-111111111111',
  'paula@example.test': '22222222-2222-4222-8222-222222222222'
};
const user = email => ({ id: ids[email], email, aud: 'authenticated', role: 'authenticated', created_at: '2026-01-01T00:00:00Z', app_metadata: {}, user_metadata: {} });
const b64 = object => Buffer.from(JSON.stringify(object)).toString('base64url');
const token = email => b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub: ids[email], email, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 }) + '.mockSignature';
const emailFromToken = value => JSON.parse(Buffer.from(value.replace('Bearer ', '').split('.')[1], 'base64url').toString()).email;
const server = createServer((req, res) => {
  const filename = req.url === '/' ? 'index.html' : req.url.slice(1).split('?')[0];
  if (!['index.html','icon.svg','manifest.json','sw.js'].includes(filename)) { res.writeHead(404).end(); return; }
  const types = { html: 'text/html', svg: 'image/svg+xml', json: 'application/json', js: 'application/javascript' };
  res.writeHead(200, { 'Content-Type': types[filename.split('.').pop()] + ';charset=utf-8' });
  res.end(fs.readFileSync(path.join(root,filename)));
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    let apiCalls = [];
    await ctx.route('https://sqryqgdplpdtezxlbfhb.supabase.co/**', async route => {
      const req = route.request(), url = new URL(req.url());
      const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      apiCalls.push(url.pathname);
      const respond = (body, status=200) => route.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
      if (url.pathname === '/auth/v1/token') {
        const body = req.postDataJSON();
        if (!ids[body.email] || body.password !== 'password-test') return respond({ error_code:'invalid_credentials', msg:'Invalid login credentials' }, 400);
        return respond({access_token:token(body.email), token_type:'bearer', expires_in:3600, refresh_token:'test-refresh-' + body.email, user:user(body.email)});
      }
      if (url.pathname === '/auth/v1/user') {
        return respond(user(emailFromToken(req.headers().authorization)));
      }
      if (url.pathname === '/auth/v1/logout') return route.fulfill({status:204,headers:cors});
      return respond({ message:'Unexpected request' }, 404);
    });
    const page = await ctx.newPage();
    const errors = []; page.on('pageerror', err => errors.push(err.message));
    const origin = 'http://127.0.0.1:' + server.address().port + '/';
    await page.goto(origin);
    await page.waitForFunction(() => !document.getElementById('loginSubmit').disabled);
    assert(await page.locator('#financeApp').isHidden());
    await page.evaluate(() => localStorage.setItem('meuFinanceiro_v2', 'legacy-untouched'));
    const login = async (email, pass) => {
      await page.locator('#loginEmail').fill(email);
      await page.locator('#loginPassword').fill(pass);
      await page.locator('#loginSubmit').click();
    };
    await login('rafa@example.test', 'wrong');
    await page.getByText('E-mail ou senha incorretos.').waitFor();
    assert(await page.locator('#financeApp').isHidden());
    await login('rafa@example.test', 'password-test');
    await page.locator('#financeApp').waitFor({state:'visible'});
    assert.equal(await page.locator('#userEmail').textContent(), 'rafa@example.test');
    await page.locator('[data-act="new"]').first().click();
    await page.locator('#cents').fill('123.45');
    await page.locator('#description').fill('Mercado Rafael');
    await page.locator('#form button.primary').click();
    await page.getByText('Mercado Rafael',{exact:true}).first().waitFor({state:'visible'});
    const downloadPromise = page.waitForEvent('download');
    await page.locator('[data-act="backup"]').click();
    const download = await downloadPromise;
    const backup = JSON.parse(fs.readFileSync(await download.path(),'utf8'));
    assert.equal(backup.transactions.length,1);
    const dialogs = [];
    const accept = async dialog => { dialogs.push(dialog.type()); await dialog.accept(); };
    page.on('dialog',accept);
    await page.locator('#file').setInputFiles({name:'test.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(backup))});
    await page.waitForFunction(() => document.getElementById('file').value === '');
    page.off('dialog',accept);
    assert.deepEqual(dialogs,['confirm','alert']);
    await page.locator('.nav [data-id="reports"]').click();
    await page.locator('#report').getByText('Despesas por categoria',{exact:true}).waitFor();
    await page.reload();
    await page.locator('#financeApp').waitFor({state:'visible'});
    await page.getByText('Mercado Rafael',{exact:true}).first().waitFor({state:'visible'});
    await page.locator('#logout').click();
    await page.locator('#loginScreen').waitFor({state:'visible'});
    await page.waitForFunction(() => !document.getElementById('loginSubmit').disabled);
    assert.equal(await page.locator('#recent').textContent(), '');
    await login('paula@example.test','password-test');
    await page.locator('#financeApp').waitFor({state:'visible'});
    assert.equal(await page.locator('#userEmail').textContent(), 'paula@example.test');
    assert.equal(await page.getByText('Mercado Rafael',{exact:true}).count(),0);
    await page.locator('#logout').click();
    await page.waitForFunction(() => !document.getElementById('loginSubmit').disabled);
    await login('rafa@example.test','password-test');
    await page.locator('#financeApp').waitFor({state:'visible'});
    await page.getByText('Mercado Rafael',{exact:true}).first().waitFor({state:'visible'});
    const saved = await page.evaluate(() => ({
      legacy:localStorage.getItem('meuFinanceiro_v2'),
      r:JSON.parse(localStorage.getItem('meuFinanceiro_v2_user_11111111-1111-4111-8111-111111111111')),
      p:JSON.parse(localStorage.getItem('meuFinanceiro_v2_user_22222222-2222-4222-8222-222222222222'))
    }));
    assert.equal(saved.legacy,'legacy-untouched');
    assert.equal(saved.r.transactions.length,1);
    assert.equal(saved.p.transactions.length,0);
    assert(apiCalls.every(s=>s.startsWith('/auth/v1/')));
    assert.deepEqual(errors,[]);
    console.log('Autenticação simulada: erro, login, lançamento, relatório, sessão persistente, logout e isolamento entre dois usuários OK.');
    await page.screenshot({path:'/tmp/meu-financeiro-app.png'});
    await page.setViewportSize({width:1280,height:800});
    assert(await page.locator('#financeApp').isVisible());
    await page.setViewportSize({width:390,height:844});
    await page.locator('#logout').click();
    await page.waitForFunction(() => !document.getElementById('loginSubmit').disabled);
    await page.screenshot({path:'/tmp/meu-financeiro-login.png'});
  } finally { await browser.close(); server.close(); }
})().catch(err => { console.error(err); server.close(); process.exitCode=1; });
