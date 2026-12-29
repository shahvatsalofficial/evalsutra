// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// OSC-157: turn public registry metadata into dated comparison facts.
export const FACTS = ['benchmark', 'license', 'installSize', 'offline', 'lastRelease', 'os', 'features'];

export function registryUrl(reg) {
  if (reg.type === 'npm') return `https://registry.npmjs.org/${encodeURIComponent(reg.name)}`;
  if (reg.type === 'pypi') return `https://pypi.org/pypi/${encodeURIComponent(reg.name)}/json`;
  throw new Error(`unknown registry ${reg.type}`);
}

export function pageUrl(reg) {
  return reg.type === 'npm' ? `https://www.npmjs.com/package/${reg.name}` : `https://pypi.org/project/${reg.name}/`;
}

export function normaliseLicense(raw, classifiers = []) {
  const text = `${raw || ''} ${classifiers.filter(c => c.startsWith('License ::')).join(' ')}`;
  if (/Apache/i.test(text)) return 'Apache-2.0';
  if (/\bMIT\b/.test(text)) return 'MIT';
  if (/Elastic/i.test(text)) return 'Elastic-2.0';
  if (/BSD/i.test(text)) return 'BSD';
  const first = String(raw || '').trim().split('\n')[0].slice(0, 40);
  return first || 'not stated';
}

export function fromRegistry(reg, doc) {
  if (reg.type === 'npm') {
    const version = doc['dist-tags']?.latest;
    const meta = doc.versions?.[version];
    if (!meta) throw new Error(`${reg.name}: no latest version`);
    return {
      version,
      license: normaliseLicense(typeof meta.license === 'string' ? meta.license : meta.license?.type),
      installSize: meta.dist?.unpackedSize ?? null,
      lastRelease: String(doc.time?.[version] || '').slice(0, 10),
      os: Array.isArray(meta.os) ? meta.os.join(', ') : 'Windows, macOS, Linux (Node.js)'
    };
  }
  const info = doc.info || {};
  const file = (doc.urls || []).find(u => u.packagetype === 'bdist_wheel') || (doc.urls || [])[0];
  if (!info.version || !file) throw new Error(`${reg.name}: no release file`);
  const cls = info.classifiers || [];
  const os = cls.filter(c => c.startsWith('Operating System ::')).map(c => c.split(' :: ')[1]);
  return {
    version: info.version,
    license: normaliseLicense(info.license_expression || info.license, cls),
    installSize: file.size ?? null,
    lastRelease: String(file.upload_time || '').slice(0, 10),
    os: os.length && !os.includes('OS Independent') ? [...new Set(os)].join(', ') : 'Windows, macOS, Linux (Python)'
  };
}

export function benchmarkFact(tool, bench, date = bench.date) {
  if (tool.id === 'evalsutra') return { value: `${bench.correct} of ${bench.cases} known-answer cases correct`, source: 'benchmarks/results.json', date };
  return { value: 'not measured', source: 'scripts/compare-facts.mjs', date };
}

export function refreshTool(tool, { registry, reachable, bench, date }) {
  const facts = { ...tool.facts };
  if (registry) {
    const r = fromRegistry(tool.registry, registry);
    const source = pageUrl(tool.registry);
    for (const k of ['license', 'installSize', 'lastRelease', 'os']) facts[k] = { value: r[k], source, date };
  }
  if (reachable) for (const k of ['offline', 'features']) facts[k] = { ...facts[k], date };
  facts.benchmark = benchmarkFact(tool, bench, date);
  return { ...tool, facts };
}
