'use strict';

/* ═══════════════════════════════════════════════════════════
   admin.js — CryptoFinance Admin Panel
   Credentials stored in localStorage (demo-only).
   Default: admin / cryptofinance2026
   ═══════════════════════════════════════════════════════════ */

const ADMIN_KEY   = 'cf_admin_pass';
const CUSTOM_KEY  = 'cf_custom_news';
const SETTINGS_KEY = 'cf_settings';

/* ─── AUTH ─────────────────────────────────────────────── */
function getPass()    { return localStorage.getItem(ADMIN_KEY) || 'cryptofinance2026'; }
function isLoggedIn() { return sessionStorage.getItem('cf_auth') === '1'; }
function login(u, p)  { return u === 'admin' && p === getPass(); }
function logout()     { sessionStorage.removeItem('cf_auth'); location.reload(); }

function initAuth() {
  if (isLoggedIn()) { showAdmin(); return; }

  document.getElementById('loginBtn').addEventListener('click', () => {
    const u = document.getElementById('loginUser').value.trim();
    const p = document.getElementById('loginPass').value;
    if (login(u, p)) {
      sessionStorage.setItem('cf_auth', '1');
      showAdmin();
    } else {
      document.getElementById('loginError').style.display = '';
    }
  });

  document.getElementById('loginPass').addEventListener('keydown', e => {
    if (e.key === 'Enter') document.getElementById('loginBtn').click();
  });
}

function showAdmin() {
  document.getElementById('loginScreen').style.display = 'none';
  document.getElementById('adminWrap').style.display   = 'flex';
  initAdmin();
}

/* ─── DATA ─────────────────────────────────────────────── */
function getCustomNews() {
  try { return JSON.parse(localStorage.getItem(CUSTOM_KEY) || '[]'); } catch { return []; }
}
function saveCustomNews(arr) { localStorage.setItem(CUSTOM_KEY, JSON.stringify(arr)); }

function allNews() {
  const base   = typeof STATIC_NEWS !== 'undefined' ? STATIC_NEWS : [];
  const custom = getCustomNews();
  // Custom first (most recent additions appear at top)
  return [...custom, ...base];
}

/* ─── NAVIGATION ───────────────────────────────────────── */
const pageTitles = {
  dashboard: 'Dashboard',
  news:      'Haber Yönetimi',
  add:       'Yeni Haber Ekle',
  settings:  'Ayarlar',
};

function navigate(section) {
  document.querySelectorAll('.admin-nav-link').forEach(l => l.classList.toggle('active', l.dataset.section === section));
  document.querySelectorAll('.admin-section').forEach(s => s.classList.toggle('active', s.id === `section-${section}`));
  document.getElementById('pageTitle').textContent = pageTitles[section] || '';

  if (section === 'dashboard') renderDashboard();
  if (section === 'news')      renderNewsTable();
}

/* ─── DASHBOARD ────────────────────────────────────────── */
function renderDashboard() {
  const news     = allNews();
  const custom   = getCustomNews();
  const breaking = news.filter(a => a.tag === 'BREAKING').length;
  const turkey   = news.filter(a => a.tag === 'TURKEY').length;
  const today    = news.filter(a => (Date.now() - new Date(a.pubDate).getTime()) < 86_400_000).length;

  document.getElementById('statTotal').textContent    = news.length;
  document.getElementById('statBreaking').textContent = breaking;
  document.getElementById('statToday').textContent    = today;
  document.getElementById('statTurkey').textContent   = turkey;

  // Category bars
  const cats = { crypto: 0, markets: 0, technology: 0, economy: 0 };
  news.forEach(a => { if (cats[a.cat] !== undefined) cats[a.cat]++; });
  const maxCat = Math.max(...Object.values(cats), 1);
  document.getElementById('catBars').innerHTML = Object.entries(cats).map(([k, v]) => `
    <div class="bar-item">
      <div class="bar-label"><span>${k.charAt(0).toUpperCase()+k.slice(1)}</span><span>${v}</span></div>
      <div class="bar-track"><div class="bar-fill" style="width:${(v/maxCat*100).toFixed(0)}%"></div></div>
    </div>`).join('');

  // Source bars
  const srcMap = {};
  news.forEach(a => { srcMap[a.source] = (srcMap[a.source] || 0) + 1; });
  const sortedSrc = Object.entries(srcMap).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const maxSrc = sortedSrc[0]?.[1] || 1;
  document.getElementById('sourceBarsAdmin').innerHTML = sortedSrc.map(([k, v]) => `
    <div class="bar-item">
      <div class="bar-label"><span>${k}</span><span>${v}</span></div>
      <div class="bar-track"><div class="bar-fill" style="width:${(v/maxSrc*100).toFixed(0)}%"></div></div>
    </div>`).join('');

  // Recent table (last 8)
  renderTableRows(document.getElementById('recentTbody'), news.slice(0, 8), true);
}

/* ─── NEWS TABLE ───────────────────────────────────────── */
let newsFilter = { search: '', cat: '', tag: '' };

function renderNewsTable() {
  const all = allNews();
  const filtered = all.filter(a => {
    const s = newsFilter.search.toLowerCase();
    const matchSearch = !s || a.title.toLowerCase().includes(s) || a.source.toLowerCase().includes(s);
    const matchCat    = !newsFilter.cat || a.cat === newsFilter.cat;
    const matchTag    = !newsFilter.tag || a.tag === newsFilter.tag;
    return matchSearch && matchCat && matchTag;
  });
  renderTableRows(document.getElementById('newsTbody'), filtered, false);
}

function renderTableRows(tbody, rows, compact) {
  const custom = getCustomNews();
  const base   = typeof STATIC_NEWS !== 'undefined' ? STATIC_NEWS : [];

  tbody.innerHTML = rows.map((a, i) => {
    const isCustom = custom.includes(a);
    const globalIdx = isCustom ? custom.indexOf(a) : -1;
    const timeStr = timeAgoAdmin(a.pubDate);
    const tagHtml = a.tag
      ? `<span class="tag-pill tag-${a.tag}">${a.tag}</span>`
      : '<span style="color:#bbb">—</span>';

    return `<tr>
      <td style="color:#bbb;font-size:11px">${i + 1}</td>
      <td class="title-cell">${a.title}${!isCustom ? '<span class="badge-static">static</span>' : ''}</td>
      <td>${a.source}</td>
      <td>${a.cat}</td>
      <td>${tagHtml}</td>
      <td style="color:#888;font-size:11px">${timeStr}</td>
      <td>
        <div class="action-btns">
          ${isCustom
            ? `<button class="btn-edit" data-cidx="${globalIdx}">Düzenle</button>
               <button class="btn-del"  data-cidx="${globalIdx}">Sil</button>`
            : `<span style="font-size:11px;color:#bbb">Statik</span>`
          }
        </div>
      </td>
    </tr>`;
  }).join('');

  // Edit buttons
  tbody.querySelectorAll('.btn-edit[data-cidx]').forEach(btn => {
    btn.addEventListener('click', () => editCustom(parseInt(btn.dataset.cidx)));
  });
  // Delete buttons
  tbody.querySelectorAll('.btn-del[data-cidx]').forEach(btn => {
    btn.addEventListener('click', () => confirmDelete(parseInt(btn.dataset.cidx)));
  });
}

/* ─── ADD / EDIT ───────────────────────────────────────── */
function resetForm() {
  document.getElementById('editIdx').value     = '-1';
  document.getElementById('fTitle').value      = '';
  document.getElementById('fDesc').value       = '';
  document.getElementById('fContent').value    = '';
  document.getElementById('fCat').value        = 'crypto';
  document.getElementById('fTag').value        = '';
  document.getElementById('fSource').value     = '';
  document.getElementById('fLink').value       = '';
  document.getElementById('fThumb').value      = '';
  document.getElementById('formTitle').textContent = 'Yeni Haber Ekle';
  document.getElementById('cancelEditBtn').style.display = 'none';
  document.getElementById('formSuccess').style.display  = 'none';
}

function editCustom(idx) {
  const custom = getCustomNews();
  const a = custom[idx];
  if (!a) return;
  navigate('add');
  document.getElementById('editIdx').value     = idx;
  document.getElementById('fTitle').value      = a.title;
  document.getElementById('fDesc').value       = a.description;
  document.getElementById('fContent').value    = a._content || '';
  document.getElementById('fCat').value        = a.cat;
  document.getElementById('fTag').value        = a.tag || '';
  document.getElementById('fSource').value     = a.source;
  document.getElementById('fLink').value       = a.link;
  document.getElementById('fThumb').value      = a.thumbnail || '';
  document.getElementById('formTitle').textContent = 'Haber Düzenle';
  document.getElementById('cancelEditBtn').style.display = '';
}

function saveNews() {
  const title  = document.getElementById('fTitle').value.trim();
  const desc   = document.getElementById('fDesc').value.trim();
  const source = document.getElementById('fSource').value.trim();
  const link   = document.getElementById('fLink').value.trim();

  if (!title || !desc || !source || !link) {
    alert('Lütfen zorunlu alanları doldurun (Başlık, Açıklama, Kaynak, URL).');
    return;
  }

  const article = {
    title,
    description: desc,
    _content:    document.getElementById('fContent').value.trim(),
    cat:         document.getElementById('fCat').value,
    tag:         document.getElementById('fTag').value || null,
    source,
    link,
    thumbnail:   document.getElementById('fThumb').value.trim() || 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=800&q=80',
    pubDate:     new Date().toISOString(),
    lang:        'tr',
  };

  const custom = getCustomNews();
  const editIdx = parseInt(document.getElementById('editIdx').value);

  if (editIdx >= 0) {
    custom[editIdx] = article;
  } else {
    custom.unshift(article);
  }
  saveCustomNews(custom);

  const success = document.getElementById('formSuccess');
  success.style.display = '';
  setTimeout(() => { success.style.display = 'none'; }, 3000);
  if (editIdx < 0) resetForm();
}

/* ─── DELETE ───────────────────────────────────────────── */
let pendingDeleteIdx = -1;

function confirmDelete(idx) {
  pendingDeleteIdx = idx;
  document.getElementById('deleteModal').style.display = 'flex';
}
function doDelete() {
  if (pendingDeleteIdx < 0) return;
  const custom = getCustomNews();
  custom.splice(pendingDeleteIdx, 1);
  saveCustomNews(custom);
  pendingDeleteIdx = -1;
  document.getElementById('deleteModal').style.display = 'none';
  renderNewsTable();
}

/* ─── SETTINGS ─────────────────────────────────────────── */
function saveSettings() {
  const newPass  = document.getElementById('sNewPass').value;
  const newPass2 = document.getElementById('sNewPass2').value;

  if (newPass) {
    if (newPass !== newPass2) { alert('Şifreler eşleşmiyor.'); return; }
    if (newPass.length < 6)   { alert('Şifre en az 6 karakter olmalı.'); return; }
    localStorage.setItem(ADMIN_KEY, newPass);
    document.getElementById('sNewPass').value  = '';
    document.getElementById('sNewPass2').value = '';
  }

  const settings = {
    siteTitle: document.getElementById('sSiteTitle').value,
    siteDesc:  document.getElementById('sSiteDesc').value,
    refresh:   parseInt(document.getElementById('sRefresh').value) || 120,
  };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));

  const el = document.getElementById('settingsSuccess');
  el.style.display = '';
  setTimeout(() => { el.style.display = 'none'; }, 3000);
}

function exportData() {
  const data = JSON.stringify(getCustomNews(), null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = 'cryptofinance-news.json';
  a.click();
  URL.revokeObjectURL(url);
}

function clearCustom() {
  if (!confirm('Tüm özel haberler silinecek. Emin misiniz?')) return;
  localStorage.removeItem(CUSTOM_KEY);
  renderNewsTable();
}

/* ─── HELPERS ──────────────────────────────────────────── */
function timeAgoAdmin(dateStr) {
  const diff = (Date.now() - new Date(dateStr).getTime()) / 1000;
  if (diff < 3600)  return Math.floor(diff / 60) + 'dk önce';
  if (diff < 86400) return Math.floor(diff / 3600) + 's önce';
  return Math.floor(diff / 86400) + 'g önce';
}

/* ─── INIT ADMIN ───────────────────────────────────────── */
function initAdmin() {
  // Nav links
  document.querySelectorAll('.admin-nav-link').forEach(link => {
    link.addEventListener('click', e => {
      e.preventDefault();
      navigate(link.dataset.section);
    });
  });

  // Logout
  document.getElementById('logoutBtn').addEventListener('click', logout);

  // News table filters
  document.getElementById('newsSearch').addEventListener('input', e => {
    newsFilter.search = e.target.value;
    renderNewsTable();
  });
  document.getElementById('newsCatFilter').addEventListener('change', e => {
    newsFilter.cat = e.target.value;
    renderNewsTable();
  });
  document.getElementById('newsTagFilter').addEventListener('change', e => {
    newsFilter.tag = e.target.value;
    renderNewsTable();
  });

  // Save news
  document.getElementById('saveNewsBtn').addEventListener('click', saveNews);
  document.getElementById('cancelEditBtn').addEventListener('click', () => {
    resetForm();
    navigate('add');
  });

  // Delete modal
  document.getElementById('confirmDeleteBtn').addEventListener('click', doDelete);
  document.getElementById('cancelDeleteBtn').addEventListener('click', () => {
    document.getElementById('deleteModal').style.display = 'none';
  });

  // Settings
  document.getElementById('saveSettingsBtn').addEventListener('click', saveSettings);
  document.getElementById('exportBtn').addEventListener('click', exportData);
  document.getElementById('clearCustomBtn').addEventListener('click', clearCustom);

  // Load settings values
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    if (s.siteTitle) document.getElementById('sSiteTitle').value = s.siteTitle;
    if (s.siteDesc)  document.getElementById('sSiteDesc').value  = s.siteDesc;
    if (s.refresh)   document.getElementById('sRefresh').value   = s.refresh;
  } catch {}

  // Start on dashboard
  navigate('dashboard');
}

/* ─── BOOTSTRAP ────────────────────────────────────────── */
initAuth();
