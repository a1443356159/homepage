import { randomBytes } from 'node:crypto';
import { config, loadStats, protect, siteOrigin, validLogin } from '../lib/site-analytics.mjs';
import { renderStats } from '../lib/traffic-dashboard.mjs';

export default async function handler(req, res) {
  protect(res);
  const settings = config();
  if (!settings || req.headers.host !== new URL(siteOrigin).host) return res.status(404).end();
  if (req.method !== 'GET') return res.setHeader('Allow', 'GET').status(405).end();
  if (!validLogin(req.headers.authorization, settings.password)) {
    res.setHeader('WWW-Authenticate', 'Basic realm="Homepage analytics", charset="UTF-8"');
    return res.status(401).end();
  }
  const range = new URL(req.url, siteOrigin).searchParams.get('days') === '30' ? 30 : 7;
  try {
    const stats = await loadStats(settings, Date.now(), range);
    const nonce = randomBytes(16).toString('base64');
    res.setHeader('Content-Security-Policy', `script-src 'nonce-${nonce}'; default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`);
    return res.setHeader('Content-Type', 'text/html; charset=utf-8').status(200).end(renderStats(stats, range, nonce));
  } catch {
    return res.status(503).end('Statistics unavailable.');
  }
}
