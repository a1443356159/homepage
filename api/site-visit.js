import { config, eventCommand, normalizedIp, protect, redis, siteOrigin } from '../lib/site-analytics.mjs';

export default async function handler(req, res) {
  protect(res);
  const settings = config();
  if (!settings || req.headers.host !== new URL(siteOrigin).host) return res.status(404).end();
  if (req.method !== 'POST') return res.setHeader('Allow', 'POST').status(405).end();
  if (req.headers.origin !== siteOrigin || (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')) {
    return res.status(403).end();
  }
  if (req.headers['sec-gpc'] === '1' || req.headers.dnt === '1') return res.status(204).end();
  if (/bot|spider|crawler|preview|headless|lighthouse/i.test(req.headers['user-agent'] || '')) return res.status(204).end();
  if (typeof req.body !== 'string' || !/^text\/plain(?:;|$)/i.test(req.headers['content-type'] || '')) return res.status(400).end();
  const ip = normalizedIp(req.headers['x-vercel-forwarded-for']);
  if (req.body !== 'view' || !ip) return res.status(400).end();
  try {
    await redis(settings, '/', eventCommand(Date.now(), ip, settings.hmac, req.headers['x-vercel-ip-country']));
    return res.status(204).end();
  } catch {
    return res.status(503).end();
  }
}
