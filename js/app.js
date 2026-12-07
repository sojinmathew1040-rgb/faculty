/* Faculty Curriculum Management System — single script for all pages.
   Content comes from materials/academic-index.json and each subject's JSON files. */
(() => {
'use strict';
const C = window.FACULTY_CONFIG, F = C.faculty, $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Path safety: relative only, no scheme, no "..", encoded per segment (handles spaces/special chars)
const safeRel = p => typeof p === 'string' && p && !/^([a-z][a-z0-9+.-]*:|\/|\\)/i.test(p) && !p.split(/[\\/]/).includes('..');
const enc = p => p.split('/').map(encodeURIComponent).join('/');
const getJSON = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' (HTTP ' + r.status + ')'); return r.json(); };
const state = (m, err) => `<p class="state${err ? ' err' : ''}" role="${err ? 'alert' : 'status'}">${esc(m)}</p>`;
const yr = y => parseInt(y, 10) || 0;
const cmp = (a, b) => String(a).localeCompare(String(b), undefined, {numeric: true});
const page = document.body.dataset.page, app = $('#app');

// ---------- Theme + shell ----------
const root = document.documentElement;
root.style.setProperty('--pri', C.theme.primary); root.style.setProperty('--acc', C.theme.accent);
try { const t = localStorage.getItem('theme'); if (t) root.dataset.theme = t; } catch (e) {}
const nav = [['index.html','home','Home'],['subjects.html','subjects','Subjects'],['archive.html','archive','Academic Archive'],['profile.html','profile','Faculty Profile'],['profile.html#contact','contact','Contact']];
$('#hdr').innerHTML = `${C.demoMode ? '<div class="demo">Demo content — sample faculty data and materials, not official VJCET resources.</div>' : ''}
<header class="top"><div class="wrap"><a class="brand" href="index.html"><img src="${esc(C.college.logo)}" alt="" data-fb="logo"><span>${esc(C.college.short)} · ${esc(F.name)}</span></a>
<button class="ibtn" id="burger" aria-expanded="false" aria-controls="nav" aria-label="Menu">☰</button>
<nav id="nav" aria-label="Main">${nav.map(n => `<a href="${n[0]}" ${n[1] === page ? 'class="on" aria-current="page"' : ''}>${n[2]}</a>`).join('')}
<button class="ibtn" id="theme" aria-label="Toggle dark mode">◐</button></nav></div></header>`;
$('#ftr').innerHTML = `<footer><div class="wrap"><p>${esc(F.name)} · ${esc(F.designation)}, ${esc(F.department)}<br>
<a href="${esc(C.college.website)}" target="_blank" rel="noopener">${esc(C.college.name)}</a> · Academic year ${esc(C.currentYear)}</p>
<p>An individual faculty resource portal; not the official college website.</p></div></footer>`;
$('#burger').onclick = e => { const o = $('#nav').classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', o); };
$('#theme').onclick = () => { const t = root.dataset.theme === 'dark' ? 'light' : 'dark'; root.dataset.theme = t; try { localStorage.setItem('theme', t); } catch (e) {} };
// Image fallbacks: no fabricated assets, show initials / short name instead
document.addEventListener('error', e => {
  const i = e.target; if (!i.matches || !i.matches('img[data-fb]')) return;
  const d = document.createElement('div'); d.className = i.className + ' logo'; d.setAttribute('aria-hidden', 'true');
  d.textContent = i.dataset.fb === 'logo' ? C.college.short[0] : F.name.split(' ').map(w => w[0]).join('').slice(0, 2);
  d.style.cssText = 'display:grid;place-items:center;font-weight:700;color:#142B4A'; i.replaceWith(d);
}, true);
document.title = (page === 'home' ? '' : $('title').textContent + ' | ') + C.siteTitle;

// ---------- Data ----------
async function loadIndex() {
  const d = await getJSON('materials/academic-index.json'), seen = new Set();
  return (d.subjects || []).filter(s => {
    const ok = s && /^[\w-]+$/.test(s.id) && !seen.has(s.id) && safeRel(s.path) && s.path.startsWith('materials/');
    if (ok) { seen.add(s.id); s.path = s.path.replace(/\/?$/, '/'); } else console.warn('Skipped invalid index entry', s);
    return ok;
  });
}
const subjectUrl = s => 'subject.html?id=' + encodeURIComponent(s.id);
async function counts(list) {
  await Promise.all(list.map(async s => { try { s.count = ((await getJSON(enc(s.path) + 'materials.json')).materials || []).length; s.modCount = ((await getJSON(enc(s.path) + 'subject.json')).modules || []).length; } catch (e) { s.count = s.modCount = '–'; } }));
}
function cardHTML(s) {
  return `<article class="card"><h3>${esc(s.subjectName)}</h3><span class="meta">${esc(s.subjectCode)}</span>
  <span class="meta">${esc(s.academicYear)} · ${esc(s.branch)} · ${esc(s.semester)}</span>
  <span class="meta">${esc(s.modCount)} modules · ${esc(s.count)} resources</span>
  <a class="btn sm" href="${subjectUrl(s)}">View Subject</a></article>`;
}

// ---------- Catalog with cascading filters ----------
function catalog(el, subjects) {
  if (!subjects.length) { el.innerHTML = state('No subjects found. Add entries to materials/academic-index.json.'); return; }
  const years = [...new Set(subjects.map(s => s.academicYear))].sort((a, b) => yr(b) - yr(a));
  el.innerHTML = `<form class="filters" onsubmit="return false"><label>Academic year<select id="fy"></select></label>
  <label>Branch<select id="fb"></select></label><label>Semester<select id="fs"></select></label>
  <label>Search<input type="search" id="fq" placeholder="Subject name or code"></label></form><div id="res" class="grid" aria-live="polite"></div>`;
  const fy = $('#fy'), fb = $('#fb'), fs = $('#fs'), fq = $('#fq');
  const fill = (sel, vals, all) => { const cur = sel.value; sel.innerHTML = (all ? `<option value="">${all}</option>` : '') + vals.map(v => `<option>${esc(v)}</option>`).join(''); if (vals.includes(cur)) sel.value = cur; };
  fill(fy, years); fy.value = years.includes(C.currentYear) ? C.currentYear : years[0];
  function update(level) {
    const byY = subjects.filter(s => s.academicYear === fy.value);
    if (level < 2) fill(fb, [...new Set(byY.map(s => s.branch))].sort(cmp), 'All branches');
    const byB = byY.filter(s => !fb.value || s.branch === fb.value);
    if (level < 3) fill(fs, [...new Set(byB.map(s => s.semester))].sort(cmp), 'All semesters');
    const q = fq.value.trim().toLowerCase();
    const out = byB.filter(s => (!fs.value || s.semester === fs.value) && (!q || (s.subjectName + ' ' + s.subjectCode).toLowerCase().includes(q)));
    $('#res').innerHTML = out.length ? out.map(cardHTML).join('') : state('No subjects match these filters.');
  }
  fy.onchange = () => update(1); fb.onchange = () => update(2); fs.onchange = () => update(3); fq.oninput = () => update(3);
  update(1);
}

// ---------- Preview ----------
const TEXT = ['txt','md','csv','sql','py','c','cpp','java','js'], IMG = ['jpg','jpeg','png','webp'];
const ext = f => (f.split('.').pop() || '').toLowerCase();
const canPreview = e => e === 'pdf' || TEXT.includes(e) || IMG.includes(e);
function md(t) { // tiny safe markdown: escape first, then format
  return esc(t).split(/```[^\n]*\n?/).map((p, i) => i % 2 ? `<pre><code>${p}</code></pre>` :
    p.replace(/^### (.*)$/gm,'<h4>$1</h4>').replace(/^## (.*)$/gm,'<h3>$1</h3>').replace(/^# (.*)$/gm,'<h2>$1</h2>')
     .replace(/^[-*] (.*)$/gm,'<li>$1</li>').replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/`([^`\n]+)`/g,'<code>$1</code>')
     .replace(/(<li>.*<\/li>\n?)+/g, m => `<ul>${m}</ul>`).replace(/\n{2,}/g,'<br><br>')).join('');
}
async function preview(m) {
  const d = $('#dlg'), e = ext(m.file);
  d.innerHTML = `<div class="dh"><b>${esc(m.title)}</b><button class="btn sm ghost" id="cl" style="color:var(--ink)">Close</button></div><div class="db" id="pb">${state('Loading preview…')}</div>`;
  $('#cl').onclick = () => d.close(); d.showModal();
  const b = $('#pb');
  try {
    if (e === 'pdf') b.innerHTML = `<iframe src="${m.url}" title="${esc(m.title)}"></iframe>`;
    else if (IMG.includes(e)) b.innerHTML = `<img src="${m.url}" alt="${esc(m.title)}">`;
    else { const r = await fetch(m.url); if (!r.ok) throw new Error('HTTP ' + r.status); const t = (await r.text()).slice(0, 300000);
      b.innerHTML = e === 'md' ? md(t) : `<pre>${esc(t)}</pre>`; } // never executed, always escaped
  } catch (x) { b.innerHTML = state('Could not load this file (' + x.message + '). Check the path in materials.json.', true); }
}

// ---------- Subject page ----------
const LABELS = {syllabus:'Syllabus',modules:'Module materials',presentations:'Presentations',assignments:'Assignments','lab-materials':'Lab manuals','sample-programs':'Sample programs','question-papers':'Question papers',references:'Reference materials','additional-resources':'Additional resources'};
const label = c => LABELS[c] || c.replace(/[-_]/g, ' ').replace(/^./, x => x.toUpperCase());
async function subjectPage() {
  const id = new URLSearchParams(location.search).get('id');
  if (!id || !/^[\w-]+$/.test(id)) { app.innerHTML = `<div class="wrap">${state('No subject selected. Choose one from the Subjects page.', true)}</div>`; return; }
  const entry = (await loadIndex()).find(s => s.id === id);
  if (!entry) { app.innerHTML = `<div class="wrap">${state('Subject not found in the academic index.', true)}</div>`; return; }
  const base = enc(entry.path);
  const [sub, reg] = await Promise.all([getJSON(base + 'subject.json'), getJSON(base + 'materials.json').catch(() => ({materials: []}))]);
  document.title = sub.subjectName + ' | ' + C.siteTitle;
  const mats = (reg.materials || []).filter(m => m && m.title && safeRel(m.file)).map(m => {
    m.category = m.category || 'additional-resources'; m.url = base + enc(m.file); m.ext = ext(m.file); return m; });
  const mods = (sub.modules || []).filter(m => /^[\w-]+$/.test(m.id));
  const arch = yr(sub.academicYear) < yr(C.currentYear);
  const item = (m, i) => `<li class="mat" data-s="${esc((m.title + ' ' + (m.description || '') + ' ' + m.type + ' ' + m.file).toLowerCase())}">
    <span class="ficon">${esc(m.ext || 'file')}</span><div class="t"><b>${esc(m.title)}</b><span class="meta">${esc(m.type || label(m.category))} · .${esc(m.ext)} · ${esc(label(m.category))}</span>
    ${m.description ? `<span class="meta">${esc(m.description)}</span>` : ''}</div>
    ${canPreview(m.ext) ? `<button class="btn sm ghost" data-p="${i}" style="color:var(--ink)">Preview</button>` : ''}<a class="btn sm" href="${m.url}" download>Download</a></li>`;
  const list = a => a.length ? `<ul class="mats">${a.map(m => item(m, mats.indexOf(m))).join('')}</ul>` : '<p class="meta">No materials added yet.</p>';
  const used = new Set(), take = fn => { const a = mats.filter(m => !used.has(m) && fn(m)); a.forEach(m => used.add(m)); return a; };
  const syl = take(m => m.category === 'syllabus');
  const modHTML = mods.map(md_ => { const a = take(m => m.module === md_.id);
    return `<details class="blk"><summary><span>${esc(md_.name)}</span><span class="meta">${a.length} items</span></summary><div>${list(a)}</div></details>`; }).join('');
  const rest = take(() => true), cats = [...new Set(rest.map(m => m.category))].sort((a, b) => (Object.keys(LABELS).indexOf(a) + 99 * !(a in LABELS)) - (Object.keys(LABELS).indexOf(b) + 99 * !(b in LABELS)));
  const catHTML = cats.map(c => { const a = rest.filter(m => m.category === c); return `<details class="blk"><summary><span>${esc(label(c))}</span><span class="meta">${a.length} items</span></summary><div>${list(a)}</div></details>`; }).join('');
  app.innerHTML = `<div class="wrap"><div class="crumbs" role="navigation" aria-label="Breadcrumb"><a href="${arch?'archive':'subjects'}.html">${esc(sub.academicYear)}</a><span>${esc(sub.branch)}</span><span>${esc(sub.semester)}</span><span aria-current="page">${esc(sub.subjectName)}</span></div>
  <h1>${esc(sub.subjectName)}</h1><p class="meta">${esc(sub.subjectCode)}</p><p>${esc(sub.description)}</p>
  <dl><dt>Academic year</dt><dd>${esc(sub.academicYear)}</dd><dt>Branch</dt><dd>${esc(sub.branch)}</dd><dt>Semester</dt><dd>${esc(sub.semester)}</dd><dt>Scheme</dt><dd>${esc(sub.scheme)}</dd></dl>
  <section class="s"><div class="filters"><label>Search materials<input type="search" id="mq" placeholder="Title, type or description"></label></div>
  <h2>Syllabus</h2><details class="blk" open><summary><span>Syllabus documents</span><span class="meta">${syl.length} items</span></summary><div>${list(syl)}</div></details>
  <h2>Modules</h2>${modHTML || state('No modules defined in subject.json.')}
  ${catHTML ? '<h2>Other resources</h2>' + catHTML : ''}<p id="none" class="state" hidden>No materials match your search.</p></section></div>`;
  app.onclick = e => { const b = e.target.closest('[data-p]'); if (b) preview(mats[+b.dataset.p]); };
  $('#mq').oninput = e => { const q = e.target.value.trim().toLowerCase(); let any = false;
    app.querySelectorAll('.blk').forEach(d => { let n = 0; d.querySelectorAll('.mat').forEach(li => { const v = !q || li.dataset.s.includes(q); li.hidden = !v; n += v; });
      d.hidden = !!q && !n; if (q && n) d.open = true; any = any || n > 0; });
    $('#none').hidden = !q || any; };
}

// ---------- Other pages ----------
const tags = a => `<div class="tags">${a.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>`;
async function homePage() {
  const all = await loadIndex(), cur = all.filter(s => s.academicYear === C.currentYear); await counts(cur);
  app.innerHTML = `<section class="hero"><div class="wrap"><div><p>${esc(C.college.name)}</p><h1>${esc(F.name)}</h1>
  <p><b>${esc(F.designation)}</b> · ${esc(F.department)}</p><p>${esc(C.welcome)}</p>
  <div class="row"><a class="btn" href="subjects.html">Browse learning materials</a><a class="btn ghost" href="archive.html">Academic archive</a><a class="btn ghost" href="profile.html">Faculty profile</a></div></div>
  <img class="photo" src="${esc(F.photo)}" alt="Photograph of ${esc(F.name)}" data-fb="photo"></div></section>
  <div class="wrap"><section class="s"><h2>Subjects in ${esc(C.currentYear)}</h2>${cur.length ? `<div class="grid">${cur.map(cardHTML).join('')}</div>` : state('No subjects registered for this academic year yet.')}</section>
  ${F.expertise.length ? `<section class="s"><h2>Areas of expertise</h2>${tags(F.expertise)}</section>` : ''}
  <section class="s"><p>${esc(F.bio)}</p><a href="${esc(C.college.website)}" target="_blank" rel="noopener">Visit the ${esc(C.college.short)} website</a></section></div>`;
}
async function listPage(archive) {
  const all = await loadIndex(), list = archive ? all.filter(s => yr(s.academicYear) < yr(C.currentYear)) : all;
  await counts(list);
  app.innerHTML = `<div class="wrap"><section class="s"><h1>${archive ? 'Academic archive' : 'Subjects'}</h1>
  <p class="meta">${archive ? 'Subjects taught before ' + esc(C.currentYear) + ', with their materials.' : 'Filter by academic year, branch and semester.'}</p><div id="cat"></div></section></div>`;
  catalog($('#cat'), list);
  if (archive && !list.length) $('#cat').innerHTML = state('No archived subjects yet. Older academic years appear here once they are added to the academic index.');
}
function profilePage() {
  const sec = (t, h) => h ? `<section class="s"><h2>${t}</h2>${h}</section>` : '';
  const ul = a => a.length ? `<ul>${a.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  const links = (F.links || []).filter(l => l.url);
  app.innerHTML = `<section class="hero"><div class="wrap"><div><h1>${esc(F.name)}</h1><p><b>${esc(F.designation)}</b> · ${esc(F.department)}</p><p>${esc(C.college.name)}</p></div>
  <img class="photo" src="${esc(F.photo)}" alt="Photograph of ${esc(F.name)}" data-fb="photo"></div></section><div class="wrap">
  ${sec('About', F.bio ? `<p>${esc(F.bio)}</p>` : '')}
  ${sec('Qualifications and experience', `<dl>${F.qualifications ? `<dt>Education</dt><dd>${esc(F.qualifications)}</dd>` : ''}${F.experience ? `<dt>Teaching</dt><dd>${esc(F.experience)}</dd>` : ''}</dl>`)}
  ${sec('Areas of expertise', F.expertise.length ? tags(F.expertise) : '')}${sec('Research interests', F.research.length ? tags(F.research) : '')}
  ${sec('Research publications', ul(F.publications))}${sec('Professional achievements', ul(F.achievements))}
  <section class="s" id="contact"><h2>Contact</h2><dl>${F.email ? `<dt>Email</dt><dd><a href="mailto:${esc(F.email)}">${esc(F.email)}</a></dd>` : ''}${F.phone ? `<dt>Phone</dt><dd>${esc(F.phone)}</dd>` : ''}
  ${links.map(l => `<dt>${esc(l.label)}</dt><dd><a href="${/^https?:\/\//i.test(l.url) ? esc(l.url) : '#'}" target="_blank" rel="noopener">${esc(l.url)}</a></dd>`).join('')}</dl></section></div>`;
}

(async () => {
  try { ({home: homePage, subjects: () => listPage(false), archive: () => listPage(true), subject: subjectPage, profile: async () => profilePage()})[page](); }
  catch (e) { app.innerHTML = `<div class="wrap">${state('Something went wrong: ' + e.message + '. Serve the site over HTTP (e.g. VS Code Live Server) instead of opening files directly.', true)}</div>`; }
})();
// Async page errors
window.addEventListener('unhandledrejection', e => { app.innerHTML = `<div class="wrap">${state('Could not load content: ' + (e.reason && e.reason.message || e.reason) + '. Make sure the site is served over HTTP and the JSON files exist.', true)}</div>`; });
})();
