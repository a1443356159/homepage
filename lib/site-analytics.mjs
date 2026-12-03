import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';

export const siteOrigin = 'https://yuanyiyan.com';
const dayMs = 86400000;
const chinaMs = 28800000;

export function protect(res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  res.setHeader('Referrer-Policy', 'no-referrer');
}

export function dayAt(now, daysAgo = 0) {
  const start = Math.floor((now + chinaMs) / dayMs) * dayMs - daysAgo * dayMs;
  return { label: new Date(start).toISOString().slice(0, 10), start: (start - chinaMs) / 1000 };
}

export function config(env = process.env) {
  if (env.VERCEL_ENV !== 'production' || env.SITE_ANALYTICS_ENABLED !== '1') return null;
  const { SITE_ANALYTICS_PASSWORD: password, SITE_ANALYTICS_HMAC: hmac } = env;
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  if (!password || password.length < 32 || !hmac || hmac.length < 32 || hmac === password || !url || !token) return null;
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' || !u.hostname.endsWith('.upstash.io') ||
        u.username || u.password || u.port || u.pathname !== '/' || u.search || u.hash) return null;
    return { password, hmac, url: u.origin, token };
  } catch { return null; }
}

export function validLogin(auth, password) {
  if (typeof auth !== 'string' || !/^Basic [A-Za-z0-9+/=]{1,1024}$/i.test(auth)) return false;
  const digest = (value) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(Buffer.from(auth.slice(6), 'base64')), digest('owner:' + password));
}

export function normalizedIp(ip) {
  if (typeof ip !== 'string' || !isIP(ip) || ip.includes('%')) return null;
  if (isIP(ip) === 4) return ip;
  const canonical = new URL('http://[' + ip + ']/').hostname.slice(1, -1);
  const mapped = /^::ffff:([a-f\d]{1,4}):([a-f\d]{1,4})$/.exec(canonical);
  if (!mapped) return canonical;
  const a = Number.parseInt(mapped[1], 16), b = Number.parseInt(mapped[2], 16);
  return [a >> 8, a & 255, b >> 8, b & 255].join('.');
}

export const key = (day, kind) => 'homepage:stats:v1:' + day.label + ':' + kind;
const recordScript = `
local n = redis.call('HINCRBY', KEYS[2], ARGV[1], 1)
redis.call('EXPIREAT', KEYS[2], ARGV[4])
if n > 600 then return 0 end
if n == 1 then redis.call('HINCRBY', KEYS[1], 'ips', 1) end
redis.call('HINCRBY', KEYS[1], 'views', 1)
redis.call('EXPIREAT', KEYS[1], ARGV[3])
if ARGV[2] ~= '' then
  redis.call('ZINCRBY', KEYS[3], 1, ARGV[2])
  redis.call('EXPIREAT', KEYS[3], ARGV[3])
end
return 1
`;

export function eventCommand(now, ip, secret, region) {
  const day = dayAt(now);
  const digest = createHmac('sha256', secret).update(day.label + '\n' + ip).digest('hex');
  return ['EVAL', recordScript, 3, ...['totals', 'seen', 'regions'].map(kind => key(day, kind)),
    digest, /^[A-Z]{2}$/.test(region || '') ? region : '', day.start + 91 * 86400, day.start + 2 * 86400];
}

export async function redis(settings, endpoint, payload) {
  const result = await fetch(settings.url + endpoint, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + settings.token, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(3500),
    redirect: 'error',
  });
  if (!result.ok) throw new Error('Analytics storage unavailable');
  const data = await result.json();
  if ((Array.isArray(data) ? data : [data]).some(row => !row || 'error' in row)) throw new Error('Analytics storage rejected request');
  return data;
}

const count = (value) => Number.isSafeInteger(Number(value)) && Number(value) > 0 ? Number(value) : 0;

export async function loadStats(settings, now, days) {
  const dates = Array.from({length: days}, (_, i) => dayAt(now, i));
  const result = await redis(settings, '/pipeline', [
    ...dates.map(d => ['HMGET', key(d, 'totals'), 'views', 'ips']),
    ['ZUNION', days, ...dates.map(d => key(d, 'regions')), 'WITHSCORES'],
  ]);
  if (result.length !== days + 1) throw new Error('Unexpected analytics response');
  function pairs(items) {
    if (!Array.isArray(items)) return [];
    const rows = [];
    for (let i=0; i+1<items.length; i+=2) {
      if (typeof items[i] === 'string') rows.push([items[i], count(items[i+1])]);
    }
    return rows.sort((a,b) => b[1]-a[1]).slice(0, 20);
  }
  return {
    days: dates.map((d,i) => ({ date: d.label, views: count(result[i].result?.[0]), ips: count(result[i].result?.[1]) })).reverse(),
    regions: pairs(result[days].result),
  };
}
