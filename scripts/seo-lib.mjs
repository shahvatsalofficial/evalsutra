// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// OSC-79: canonical URLs, sitemap, 404 page, structured data and verification files for Pages.
import { readJsonFile, xml } from './gen-lib.mjs';

export const seoConfig = root => readJsonFile(root, 'data/seo.json');

export function canonicalUrl(seo, file) {
  if (Object.hasOwn(seo.cleanUrls, file)) return seo.site + seo.cleanUrls[file];
  if (file.startsWith('evidence/')) return seo.site + file;
  return `${seo.site}html/${file}`;
}

export const cardName = file => `${file.replace(/\//g, '-').replace(/\.html$/, '')}.png`;

export function renderSitemap(seo, files) {
  const urls = [...new Set(files.map(f => canonicalUrl(seo, f)))].sort();
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${xml(u)}</loc></url>`).join('\n')}\n</urlset>\n`;
}

export function render404(seo) {
  const base = new URL(seo.site).pathname;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page not found | EvalSutra AI</title><meta name="robots" content="noindex"><link rel="icon" type="image/svg+xml" href="${base}html/assets/favicon.svg"><style>body{font:17px/1.6 system-ui,sans-serif;background:#FDF9EF;color:#1D1608;margin:0;padding:48px 20px}main{max-width:640px;margin:0 auto}a{color:#8A5300}@media (prefers-color-scheme:dark){body{background:#150F05;color:#F8F0DD}a{color:#FFC94D}}</style></head><body><main><h1>Page not found</h1><p>This page does not exist or has moved.</p><ul><li><a href="${base}">Home</a></li><li><a href="${base}html/05-user-guide.html">User guide</a></li><li><a href="${base}faq/">FAQ</a></li><li><a href="${base}compare/">Compare</a></li></ul></main></body></html>\n`;
}

export function verificationFiles(seo) {
  const out = {};
  const { google, bing } = seo.verification || {};
  if (google) {
    if (!/^google[0-9a-f]{8,32}\.html$/.test(google)) throw new Error('bad Google verification file name');
    out[google] = `google-site-verification: ${google}\n`;
  }
  if (bing) {
    if (!/^[0-9A-F]{16,64}$/i.test(bing)) throw new Error('bad Bing verification code');
    out['BingSiteAuth.xml'] = `<?xml version="1.0"?>\n<users>\n\t<user>${bing}</user>\n</users>\n`;
  }
  return out;
}

export function indexNowBody(seo, files) {
  const host = new URL(seo.site).host;
  return { host, key: seo.indexNowId, keyLocation: `${seo.site}${seo.indexNowId}.txt`, urlList: [...new Set(files.map(f => canonicalUrl(seo, f)))].sort() };
}
