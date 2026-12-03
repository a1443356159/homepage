import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { execFileSync } from 'node:child_process';
import { config, dayAt, eventCommand, key, normalizedIp, siteOrigin, validLogin } from '../lib/site-analytics.mjs';
import dashboard from '../api/site-analytics.js';
import collector from '../api/site-visit.js';

const creds = { SITE_ANALYTICS_ENABLED: '1', VERCEL_ENV: 'production',
  SITE_ANALYTICS_PASSWORD: 'private-owner-passphrase-fixture-2026',
  SITE_ANALYTICS_HMAC: 'another-random-secret-fixture-2026',
  KV_REST_API_URL: 'https://example.upstash.io', KV_REST_API_TOKEN: 'fixture-token',
};
function response() {
  return { code: 0, headers: {}, status(n) { this.code=n; return this; },
    setHeader(k,v) { this.headers[k]=v; return this; }, end(b) { this.body=b; return this; } };
}
const auth = 'Basic ' + Buffer.from('owner:' + creds.SITE_ANALYTICS_PASSWORD).toString('base64');

test('validated inputs and exact Beijing midnight, with canonical IP normalization', () => {
  assert.equal(dayAt(Date.parse('2026-12-02T15:59:59Z')).label, '2026-12-02');
  assert.equal(dayAt(Date.parse('2026-12-02T16:00:00Z')).label, '2026-12-03');
  assert.equal(normalizedIp('2001:DB8:0000:1234::0A'), normalizedIp('2001:db8:0:1234::a'));
  assert.equal(normalizedIp('::ffff:203.0.113.57'), normalizedIp('203.0.113.57'));
  assert.equal(normalizedIp('203.0.113.57, 192.0.2.1'), null);
  assert.equal(normalizedIp('fe80::1%en0'), null);
  for (const overrides of [{VERCEL_ENV:'preview'}, {SITE_ANALYTICS_ENABLED:'0'}, {SITE_ANALYTICS_PASSWORD:'short'},
      {KV_REST_API_URL:'https://upstash.io.evil.test'}, {KV_REST_API_URL:'https://legit.upstash.io/?leak=true'}]) {
    assert.equal(config({...creds,...overrides}), null);
  }
  assert.ok(config(creds));
  assert.ok(validLogin(auth, creds.SITE_ANALYTICS_PASSWORD));
  assert.equal(validLogin('Basic ' + Buffer.from('owner:wrong').toString('base64'),creds.SITE_ANALYTICS_PASSWORD),false);
});

test('no raw address leaves the handler; digests rotate and lifetimes are fixed', () => {
  const ip = '203.0.113.57', now = Date.parse('2026-12-03T02:00:00Z');
  const make = (t) => eventCommand(t, normalizedIp(ip), creds.SITE_ANALYTICS_HMAC, 'CN');
  const command = make(now);
  assert.equal(JSON.stringify(command).includes(ip), false);
  assert.equal(command[7], 'CN');
  assert.equal(command[6], make(now+120000)[6]);
  assert.notEqual(command[6],make(now+86400000)[6]);
  assert.deepEqual(command.slice(-2),[91,2].map(n => dayAt(now).start+n*86400));
});

test('production handlers deny guests, honor privacy signals, and render a working globe from stored counts', async (t) => {
  const prior = Object.fromEntries(Object.keys(creds).map(k=>[k,process.env[k]]));
  t.after(() => { for (const [k,v] of Object.entries(prior)) { if (v === undefined) delete process.env[k]; else process.env[k]=v; } });
  Object.assign(process.env,creds);
  const calls = [];
  t.mock.method(globalThis,'fetch',async (url,opts) => {
    const command=JSON.parse(opts.body); calls.push([url,command]);
    assert.equal(opts.headers.Authorization,'Bearer fixture-token');
    if (!url.endsWith('/pipeline')) return Response.json({result:1});
    assert.equal(command.length,31);
    return Response.json([
      ...Array.from({length:30},(_,i)=>({result:i===0?[17,9]:[0,0]})),
      { result:['CN',11,'US',6] },
    ]);
  });
  const admin = { method:'GET',url:'/analytics?days=30',headers:{host:'yuanyiyan.com'} };
  let res=response();
  await dashboard(admin,res);
  assert.equal(res.code,401);
  assert.match(res.headers['WWW-Authenticate'],/^Basic/);
  assert.match(res.headers['Cache-Control'],/no-store/);
  assert.equal(calls.length,0);

  let req = {method:'POST',body:'view',headers:{host:'yuanyiyan.com',origin:siteOrigin,'content-type':'text/plain;charset=UTF-8',
    'x-vercel-forwarded-for':'203.0.113.57','x-forwarded-for':'10.0.0.95','x-vercel-ip-country':'CN'}};
  const captured = async (headers, status) => {
    const r = response(); await collector({...req,headers:{...req.headers,...headers}},r); assert.equal(r.code,status);
  };
  await captured({origin:'https://other.example'},403);
  await captured({'sec-gpc':'1'},204);
  await captured({'x-vercel-forwarded-for':undefined},400);
  assert.equal(calls.length,0);
  await captured({},204);
  assert.equal(calls.length,1);
  assert.equal(JSON.stringify(calls).includes('203.0.113.57'),false);
  assert.equal(JSON.stringify(calls).includes('10.0.0.95'),false);
  assert.equal(calls[0][1][7],'CN');

  admin.headers.authorization=auth;
  res=response();
  await dashboard(admin,res);
  assert.equal(res.code,200);
  assert.match(res.body,/访问小地球/);
  assert.match(res.body,/今日独立 IP/);
  assert.match(res.body,/近 30 天浏览量/);
  assert.doesNotMatch(res.body,/每日趋势|热门页面|今日 IP 网段/);
  const script = /<script nonce="([^"]+)">([\s\S]+)<\/script>/.exec(res.body);
  assert.ok(script);
  assert.ok(res.headers['Content-Security-Policy'].includes("'nonce-" + script[1] + "'"));
  const nodes={};
  const list = ['CN','US'].map(id => ({dataset:{region:id},addEventListener(_,fn){this.click=fn;},setAttribute(_,value){this.pressed=value;}}));
  const ctx = new Proxy({}, { get(_o,k) { return k === 'createRadialGradient' ? () => ({addColorStop(){}}) : () => {}; } });
  const canvas = { getContext:()=>ctx, addEventListener(){} };
  runInNewContext(script[2],{
    document:{ querySelector(s) { return s==='#visit-globe' ? canvas : (nodes[s] ||= {}); }, querySelectorAll:()=>list },
    matchMedia:()=>({matches:false,addEventListener(){}}),
  });
  list[1].click();
  assert.match(nodes['#map-selection'].textContent,/美国.*6 次浏览/);
  assert.equal(list[1].pressed,'true');
  nodes['#globe-west'].onclick();
  nodes['#globe-reset'].onclick();
  res=response();
  process.env.SITE_ANALYTICS_ENABLED='0';
  await dashboard(admin,res);
  assert.equal(res.code,404);
});

const cli = process.env.ANALYTICS_TEST_REDIS_CLI;
test('actual Redis Lua writes: duplicate IP, region tally, and retention', { skip: !cli }, () => {
  const socket = process.env.ANALYTICS_TEST_REDIS_SOCKET;
  assert.ok(socket?.startsWith('/tmp/'), 'Provide only an isolated local Unix socket');
  const run = (...args) => JSON.parse(execFileSync(cli,['-s',socket,'--json',...args.map(String)],{encoding:'utf8'}));
  const now = Date.now(), d = dayAt(now);
  for (const [ip,region] of [['203.0.113.23','CN'],['203.0.113.23','CN'],['203.0.113.59','US']]) {
    assert.equal(run(...eventCommand(now,normalizedIp(ip),creds.SITE_ANALYTICS_HMAC,region)),1);
  }
  assert.deepEqual(run('HMGET',key(d,'totals'),'views','ips'),['3','2']);
  assert.equal(Number(run('ZSCORE',key(d,'regions'),'CN')),2);
  const ttl = run('TTL',key(d,'seen'));
  assert.ok(ttl > 86400 && ttl <= 2*86400);
});
