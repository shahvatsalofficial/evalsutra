// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
(function () {
  const root = document.documentElement, body = document.body;
  const order = ['light', 'dark', 'mix', 'auto'];
  function resolved(choice) {
    if (choice !== 'auto') return choice;
    try { if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark'; } catch (e) { /* stay light */ }
    return 'light';
  }
  function setTheme(choice) {
    const t = resolved(choice);
    root.setAttribute('data-theme', t);
    root.setAttribute('data-theme-choice', choice);
    try { localStorage.setItem('es-theme', choice); } catch (e) { /* ignore */ }
    const b = document.getElementById('theme-btn');
    if (b) {
      b.setAttribute('aria-pressed', t === 'dark');
      b.setAttribute('aria-label', 'Theme ' + choice + '. Switch theme');
    }
  }
  const tb = document.getElementById('theme-btn');
  if (tb) {
    setTheme(root.getAttribute('data-theme-choice') || 'light');
    tb.addEventListener('click', function () {
      const cur = root.getAttribute('data-theme-choice') || 'light';
      setTheme(order[(order.indexOf(cur) + 1) % order.length]);
    });
  }

  const mb = document.getElementById('menu-btn');
  function menu(open) { body.classList.toggle('nav-open', open); if (mb) { mb.setAttribute('aria-expanded', String(open)); mb.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); } }
  if (mb) mb.addEventListener('click', function () { menu(!body.classList.contains('nav-open')); });
  const scrim = document.querySelector('.scrim'); if (scrim) scrim.addEventListener('click', function () { menu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') menu(false); });
  document.querySelectorAll('.side a').forEach(function (a) { a.addEventListener('click', function () { menu(false); }); });
  window.matchMedia('(min-width:960px)').addEventListener('change', function (m) { if (m.matches) menu(false); });

  function copy(text, btn) {
    const done = function () { btn.classList.add('done'); const l = btn.querySelector('.lbl'); if (l) l.textContent = 'Copied'; setTimeout(function () { btn.classList.remove('done'); if (l) l.textContent = 'Copy'; }, 1600); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, function () {});
    else { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch (e) { /* ignore */ } t.remove(); }
  }
  document.querySelectorAll('[data-copy]').forEach(function (b) { b.addEventListener('click', function () { copy(b.getAttribute('data-copy'), b); }); });
  document.querySelectorAll('.codewrap').forEach(function (w) {
    const pre = w.querySelector('pre'); if (!pre) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'copy'; b.setAttribute('aria-label', 'Copy code');
    const s = document.createElement('span'); s.className = 'lbl'; s.textContent = 'Copy'; b.appendChild(s); b.addEventListener('click', function () { copy(pre.innerText.replace(/\n$/, ''), b); }); w.appendChild(b);
  });

  const search = document.getElementById('doc-search');
  if (search) {
    search.addEventListener('input', function () {
      const q = String(search.value || '').trim().toLowerCase().slice(0, 80);
      document.querySelectorAll('.side a, .prose h2, .prose h3, .card').forEach(function (el) {
        if (!q) { el.hidden = false; return; }
        el.hidden = (el.textContent || '').toLowerCase().indexOf(q) === -1;
      });
    });
  }

  document.querySelectorAll('.flow').forEach(function (fig) {
    let z = 1;
    fig.querySelectorAll('[data-zoom]').forEach(function (b) {
      b.addEventListener('click', function () {
        const step = Number(b.getAttribute('data-zoom'));
        z = step === 0 ? 1 : Math.min(3, Math.max(0.5, z + step * 0.25));
        fig.setAttribute('data-scale', String(z));
        fig.querySelectorAll('.flow-svg').forEach(function (s) { s.style.width = z === 1 ? '' : Math.round(z * 100) + '%'; s.style.maxWidth = z === 1 ? '' : 'none'; });
      });
    });
  });

  const phone = window.matchMedia('(max-width:720px)');
  const fold = function () { document.querySelectorAll('details.cmp-full').forEach(function (d) { d.open = !phone.matches; }); };
  fold();
  phone.addEventListener('change', fold);

  const links = document.querySelectorAll('.toc-r a');
  if (links.length && 'IntersectionObserver' in window) {
    const map = {}; links.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
    const io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { links.forEach(function (l) { l.classList.remove('on'); }); const a = map[e.target.id]; if (a) a.classList.add('on'); } });
    }, { rootMargin: '-80px 0px -70% 0px' });
    Object.keys(map).forEach(function (id) { const h = document.getElementById(id); if (h) io.observe(h); });
  }
})();
