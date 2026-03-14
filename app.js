/* ═══════════════════════════════════════════════════════════
   CryptoFinance — app.js
   Data: CoinGecko API (free, no key needed)
         Alternative.me Fear & Greed
         RSS2JSON (rss2json.com free) for news feeds
   ═══════════════════════════════════════════════════════════ */

'use strict';

/* ─── CONFIG ──────────────────────────────────────────────── */
const CFG = {
  COINGECKO:    'https://api.coingecko.com/api/v3',
  RSS2JSON:     'https://api.rss2json.com/v1/api.json',
  FEAR_GREED:   'https://api.alternative.me/fng/',
  REFRESH_MS:   120_000,    // 2 minutes
  NEWS_PER_PAGE: 10,

  RSS_FEEDS: [
    { url: 'https://cointelegraph.com/rss',                            label: 'CoinTelegraph', cat: 'crypto'  },
    { url: 'https://www.coindesk.com/arc/outboundfeeds/rss/',          label: 'CoinDesk',      cat: 'crypto'  },
    { url: 'https://decrypt.co/feed',                                  label: 'Decrypt',       cat: 'crypto'  },
    { url: 'https://bitcoinist.com/feed/',                             label: 'Bitcoinist',    cat: 'crypto'  },
    { url: 'https://feeds.reuters.com/reuters/businessNews',           label: 'Reuters',       cat: 'markets' },
    { url: 'https://www.investing.com/rss/news_301.rss',               label: 'Investing.com', cat: 'markets' },
  ],

  TOP_COINS: [
    'bitcoin','ethereum','binancecoin','solana','ripple',
    'cardano','avalanche-2','polkadot','chainlink','dogecoin',
    'shiba-inu','matic-network','litecoin','uniswap','atom',
  ],

  GAINERS_POOL: 50,
};

/* ─── TRANSLATIONS ────────────────────────────────────────── */
const i18n = {
  en: {
    nav_all:        'All',
    nav_crypto:     'Crypto',
    nav_markets:    'Markets',
    nav_tech:       'Technology',
    nav_economy:    'Economy',
    latest_news:    'Latest News',
    loading:        'Fetching latest news…',
    refresh:        'Refresh',
    crypto_prices:  'Crypto Prices',
    fear_greed:     'Fear & Greed Index',
    global_market:  'Global Market',
    top_gainers:    'Top Gainers 24h',
    sources:        'Sources:',
    load_more:      'Load more',
    footer_desc:    'Real-time data aggregated from CoinGecko, Bloomberg, Binance & leading crypto news outlets.',
    footer_legal:   'Data provided for informational purposes only. Not financial advice.',
    updated:        'Updated',
    mcap_label:     'Market Cap',
    vol_label:      '24h Volume',
    btc_dom:        'BTC Dominance',
    coins:          'Coins',
    fg_extreme_fear:'Extreme Fear',
    fg_fear:        'Fear',
    fg_neutral:     'Neutral',
    fg_greed:       'Greed',
    fg_extreme_greed:'Extreme Greed',
    yesterday:      'Yesterday',
    days_ago:       'days ago',
    hours_ago:      'hours ago',
    mins_ago:       'min ago',
    just_now:       'just now',
    no_news:        'Could not load news. Check your connection.',
  },
  tr: {
    nav_all:        'Tümü',
    nav_crypto:     'Kripto',
    nav_markets:    'Piyasalar',
    nav_tech:       'Teknoloji',
    nav_economy:    'Ekonomi',
    latest_news:    'Son Haberler',
    loading:        'Haberler yükleniyor…',
    refresh:        'Yenile',
    crypto_prices:  'Kripto Fiyatları',
    fear_greed:     'Korku & Açgözlülük Endeksi',
    global_market:  'Küresel Piyasa',
    top_gainers:    'Günün Yükselenleri',
    sources:        'Kaynaklar:',
    load_more:      'Daha fazla göster',
    footer_desc:    'CoinGecko, Bloomberg, Binance ve önde gelen kripto haber kaynaklarından gerçek zamanlı veriler.',
    footer_legal:   'Veriler yalnızca bilgi amaçlıdır. Yatırım tavsiyesi değildir.',
    updated:        'Güncellendi',
    mcap_label:     'Piyasa Değeri',
    vol_label:      '24s Hacim',
    btc_dom:        'BTC Dominansı',
    coins:          'Coin',
    fg_extreme_fear:'Aşırı Korku',
    fg_fear:        'Korku',
    fg_neutral:     'Nötr',
    fg_greed:       'Açgözlülük',
    fg_extreme_greed:'Aşırı Açgözlülük',
    yesterday:      'Dün',
    days_ago:       'gün önce',
    hours_ago:      'saat önce',
    mins_ago:       'dk önce',
    just_now:       'az önce',
    no_news:        'Haberler yüklenemedi. Bağlantınızı kontrol edin.',
  }
};

/* ─── STATE ───────────────────────────────────────────────── */
const state = {
  lang:      'en',
  cat:       'all',
  source:    'all',
  allNews:   [],
  page:      1,
  loading:   false,
  cryptos:   [],
};

/* ─── HELPERS ─────────────────────────────────────────────── */
const t = (key) => (i18n[state.lang][key] ?? key);

function fmt(n, dec = 2) {
  if (n === undefined || n === null) return '—';
  if (n >= 1e12) return '$' + (n / 1e12).toFixed(2) + 'T';
  if (n >= 1e9)  return '$' + (n / 1e9).toFixed(2)  + 'B';
  if (n >= 1e6)  return '$' + (n / 1e6).toFixed(2)  + 'M';
  return '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
}

function fmtPrice(n) {
  if (!n) return '—';
  if (n >= 1000) return '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 });
  if (n >= 1)    return '$' + Number(n).toFixed(2);
  if (n >= 0.01) return '$' + Number(n).toFixed(4);
  return '$' + Number(n).toFixed(6);
}

function fmtPct(n) {
  if (n === undefined || n === null) return '—';
  const sign = n >= 0 ? '+' : '';
  return sign + n.toFixed(2) + '%';
}

function timeAgo(dateStr) {
  const diff = (Date.now() - new Date(dateStr).getTime()) / 1000;
  if (diff < 60)   return t('just_now');
  if (diff < 3600) return Math.floor(diff / 60) + ' ' + t('mins_ago');
  if (diff < 86400) return Math.floor(diff / 3600) + ' ' + t('hours_ago');
  if (diff < 172800) return t('yesterday');
  return Math.floor(diff / 86400) + ' ' + t('days_ago');
}

function stripHtml(html) {
  const div = document.createElement('div');
  div.innerHTML = html;
  return div.textContent || div.innerText || '';
}

function changeClass(pct) { return pct >= 0 ? 'up' : 'down'; }

/* ─── API CALLS ───────────────────────────────────────────── */
async function fetchJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function fetchCryptoPrices() {
  const ids = CFG.TOP_COINS.join(',');
  const url  = `${CFG.COINGECKO}/coins/markets?vs_currency=usd&ids=${ids}&order=market_cap_desc&per_page=15&page=1&sparkline=false&price_change_percentage=24h`;
  const data = await fetchJSON(url);
  state.cryptos = data;
  return data;
}

async function fetchGlobalMarket() {
  const data = await fetchJSON(`${CFG.COINGECKO}/global`);
  return data.data;
}

async function fetchFearGreed() {
  const data = await fetchJSON(`${CFG.FEAR_GREED}?limit=1`);
  return data.data[0];
}

async function fetchGainers() {
  const url = `${CFG.COINGECKO}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=${CFG.GAINERS_POOL}&page=1&sparkline=false&price_change_percentage=24h`;
  const data = await fetchJSON(url);
  return data.sort((a, b) => b.price_change_percentage_24h - a.price_change_percentage_24h).slice(0, 8);
}

async function fetchRssFeed(feed) {
  const url = `${CFG.RSS2JSON}?rss_url=${encodeURIComponent(feed.url)}&count=20`;
  const data = await fetchJSON(url);
  if (data.status !== 'ok') return [];
  return data.items.map(item => ({
    title:       item.title,
    link:        item.link,
    description: stripHtml(item.description || item.content || '').slice(0, 200),
    thumbnail:   item.thumbnail || item.enclosure?.link || generatePlaceholder(feed.label),
    pubDate:     item.pubDate,
    source:      feed.label,
    cat:         feed.cat,
  }));
}

function generatePlaceholder(label) {
  const colors = {
    'CoinTelegraph': '1a1a2e', 'CoinDesk': '0f3460',
    'Decrypt': '16213e', 'Bitcoinist': 'e94560',
    'Reuters': 'ff6b35', 'Investing.com': '1e3d59',
  };
  const c = colors[label] || '111111';
  return `https://via.placeholder.com/600x300/${c}/ffffff?text=${encodeURIComponent(label)}`;
}

async function fetchAllNews() {
  // Always start with static curated news (Turkey + global)
  const base = typeof STATIC_NEWS !== 'undefined' ? [...STATIC_NEWS] : [];

  // Attempt live RSS feeds in parallel — failures are silently skipped
  const results = await Promise.allSettled(CFG.RSS_FEEDS.map(f => fetchRssFeed(f)));
  const live = [];
  results.forEach(r => { if (r.status === 'fulfilled') live.push(...r.value); });

  // Deduplicate: if a live article title closely matches a static one, prefer live
  const staticTitles = new Set(base.map(a => a.title.slice(0, 40).toLowerCase()));
  const uniqueLive   = live.filter(a => !staticTitles.has(a.title.slice(0, 40).toLowerCase()));

  // Merge: static news always injected at top, live news appended after
  const merged = [...base, ...uniqueLive];
  merged.sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));

  state.allNews = merged;
  return merged;
}

/* ─── RENDER ──────────────────────────────────────────────── */

// Ticker
function renderTicker(coins) {
  if (!coins || !coins.length) return;
  const items = [...coins, ...coins].map(c => {
    const cls = changeClass(c.price_change_percentage_24h);
    return `<span class="ticker-item">
      <span class="t-name">${c.symbol.toUpperCase()}</span>
      <span class="t-price">${fmtPrice(c.current_price)}</span>
      <span class="t-change ${cls}">${fmtPct(c.price_change_percentage_24h)}</span>
    </span>`;
  }).join('');
  document.getElementById('tickerInner').innerHTML = items;
}

// Market Bar
function renderMarketBar(coins) {
  if (!coins) return;
  const top = coins.slice(0, 10);
  const html = top.map(c => {
    const cls = changeClass(c.price_change_percentage_24h);
    return `<div class="market-item">
      <span class="m-name">${c.symbol.toUpperCase()}</span>
      <span class="m-price">${fmtPrice(c.current_price)}</span>
      <span class="m-change ${cls}">${fmtPct(c.price_change_percentage_24h)}</span>
    </div>`;
  }).join('');
  document.getElementById('marketBar').innerHTML = html;
}

// Crypto sidebar list
function renderCryptoList(coins) {
  if (!coins) return;
  const html = coins.slice(0, 12).map(c => {
    const cls = changeClass(c.price_change_percentage_24h);
    return `<a class="crypto-row" href="${'https://www.coingecko.com/en/coins/' + c.id}" target="_blank" rel="noopener">
      <img class="crypto-icon" src="${c.image}" alt="${c.name}" loading="lazy" />
      <div class="crypto-info">
        <div class="crypto-name">${c.name}</div>
        <div class="crypto-sym">${c.symbol.toUpperCase()}</div>
      </div>
      <div class="crypto-right">
        <div class="crypto-price">${fmtPrice(c.current_price)}</div>
        <div class="crypto-change ${cls}">${fmtPct(c.price_change_percentage_24h)}</div>
      </div>
    </a>`;
  }).join('');
  document.getElementById('cryptoList').innerHTML = html;
}

// Fear & Greed
function renderFearGreed(fg) {
  if (!fg) return;
  const val   = parseInt(fg.value, 10);
  const label = getFGLabel(val);
  const color = getFGColor(val);
  const deg   = (val / 100) * 180;

  // Half-circle SVG gauge
  const svg = `<svg viewBox="0 0 140 70" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M10 70 A60 60 0 0 1 130 70" stroke="#eee" stroke-width="12" stroke-linecap="round" fill="none"/>
    <path d="M10 70 A60 60 0 0 1 130 70" stroke="url(#fg-grad)" stroke-width="12" stroke-linecap="round"
          fill="none" stroke-dasharray="${Math.PI * 60}" stroke-dashoffset="${Math.PI * 60 * (1 - val/100)}"/>
    <defs>
      <linearGradient id="fg-grad" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%"   stop-color="#ff3b30"/>
        <stop offset="50%"  stop-color="#F0B90B"/>
        <stop offset="100%" stop-color="#00c853"/>
      </linearGradient>
    </defs>
  </svg>`;

  document.getElementById('fearGreed').innerHTML = `
    <div class="fear-greed-box">
      <div class="fg-gauge">${svg}<div class="fg-score" style="color:${color}">${val}</div></div>
      <div class="fg-label" style="color:${color}">${label}</div>
      <div class="fg-sub">${timeAgo(new Date(fg.timestamp * 1000).toISOString())}</div>
    </div>`;
}

function getFGLabel(val) {
  if (val <= 20) return t('fg_extreme_fear');
  if (val <= 40) return t('fg_fear');
  if (val <= 60) return t('fg_neutral');
  if (val <= 80) return t('fg_greed');
  return t('fg_extreme_greed');
}
function getFGColor(val) {
  if (val <= 20) return '#ff3b30';
  if (val <= 40) return '#ff9500';
  if (val <= 60) return '#F0B90B';
  if (val <= 80) return '#30d158';
  return '#00c853';
}

// Global market
function renderGlobal(g) {
  if (!g) return;
  const mcap   = g.total_market_cap?.usd;
  const vol    = g.total_volume?.usd;
  const btcDom = g.market_cap_percentage?.btc;
  const count  = g.active_cryptocurrencies;

  document.getElementById('globalMarket').innerHTML = `
    <div class="global-stats">
      <div class="global-row"><span class="global-key">${t('mcap_label')}</span><span class="global-val">${fmt(mcap)}</span></div>
      <div class="global-row"><span class="global-key">${t('vol_label')}</span><span class="global-val">${fmt(vol)}</span></div>
      <div class="global-row"><span class="global-key">${t('btc_dom')}</span><span class="global-val">${btcDom?.toFixed(1)}%</span></div>
      <div class="global-row"><span class="global-key">${t('coins')}</span><span class="global-val">${count?.toLocaleString()}</span></div>
    </div>`;
}

// Gainers
function renderGainers(list) {
  if (!list) return;
  const html = list.map(c => {
    const cls = changeClass(c.price_change_percentage_24h);
    return `<a class="mini-row" href="${'https://www.coingecko.com/en/coins/' + c.id}" target="_blank" rel="noopener">
      <img class="mini-icon" src="${c.image}" alt="${c.name}" loading="lazy"/>
      <span class="mini-name">${c.symbol.toUpperCase()}</span>
      <span class="mini-change ${cls}">${fmtPct(c.price_change_percentage_24h)}</span>
    </a>`;
  }).join('');
  document.getElementById('gainers').innerHTML = html;
}

// Hero row
function renderHero(articles) {
  if (!articles || articles.length === 0) return;
  const [first, ...rest] = articles.slice(0, 3);

  const fHref   = articleHref(first) || first.link;
  const fTarget = articleHref(first) ? '' : 'target="_blank" rel="noopener"';

  const bigCard = `
    <div class="hero-card big">
      <a href="${fHref}" ${fTarget} style="display:contents">
        <div class="hero-img-wrap">
          <img class="hero-img" src="${first.thumbnail}" alt="" loading="lazy"
               onerror="this.src='https://images.unsplash.com/photo-1621504450181-5d356f61d307?w=800&q=80'"/>
          ${first.tag ? `<div class="hero-tag-overlay">${tagBadge(first.tag)}</div>` : ''}
        </div>
      </a>
      <div class="hero-body">
        <span class="source-tag">${first.source}</span>
        <a class="hero-title" href="${fHref}" ${fTarget}>${first.title}</a>
        <p class="hero-desc">${first.description}</p>
        <div class="hero-meta">${timeAgo(first.pubDate)} · ${first.source}</div>
      </div>
    </div>`;

  const smallCards = rest.map(a => {
    const href   = articleHref(a) || a.link;
    const target = articleHref(a) ? '' : 'target="_blank" rel="noopener"';
    return `
    <div class="hero-card">
      <div class="hero-img-wrap">
        <img class="hero-img" src="${a.thumbnail}" alt="" loading="lazy"
             onerror="this.src='https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?w=400&q=60'"/>
        ${a.tag ? `<div class="hero-tag-overlay">${tagBadge(a.tag)}</div>` : ''}
      </div>
      <div class="hero-body">
        <span class="source-tag">${a.source}</span>
        <a class="hero-title" href="${href}" ${target}>${a.title}</a>
        <div class="hero-meta">${timeAgo(a.pubDate)} · ${a.source}</div>
      </div>
    </div>`;
  }).join('');

  document.getElementById('heroRow').innerHTML = bigCard + smallCards;
}

// News grid
function getFilteredNews() {
  return state.allNews.filter(a => {
    const catOk    = state.cat    === 'all' || a.cat    === state.cat;
    const sourceOk = state.source === 'all' || a.source === state.source;
    return catOk && sourceOk;
  });
}

function renderNewsGrid(reset = false) {
  if (reset) state.page = 1;
  const filtered = getFilteredNews();
  const heroCount = 3;
  const start     = heroCount + (state.page - 1) * CFG.NEWS_PER_PAGE;
  const slice     = filtered.slice(heroCount, start + CFG.NEWS_PER_PAGE);

  if (reset && slice.length === 0) {
    document.getElementById('newsGrid').innerHTML = `<div class="error-msg"><p>${t('no_news')}</p></div>`;
    return;
  }

  const gridCards = slice.slice(0, 4).map(a => newsCard(a)).join('');
  const listItems = slice.slice(4).map(a => newsListItem(a)).join('');

  if (reset) {
    document.getElementById('newsGrid').innerHTML = gridCards + (listItems ? `<div style="grid-column:span 2">${listItems}</div>` : '');
  } else {
    const grid = document.getElementById('newsGrid');
    const list = grid.querySelector('div[style]');
    if (list) list.innerHTML += listItems;
    else grid.insertAdjacentHTML('beforeend', `<div style="grid-column:span 2">${listItems}</div>`);
    grid.insertAdjacentHTML('afterbegin', gridCards);
  }

  const hasMore = filtered.length > heroCount + state.page * CFG.NEWS_PER_PAGE;
  const btn = document.getElementById('loadMoreBtn');
  btn.style.display = hasMore ? 'block' : 'none';
}

function tagBadge(tag) {
  if (!tag) return '';
  const map = {
    BREAKING: 'badge-breaking',
    HOT:      'badge-hot',
    TURKEY:   'badge-turkey',
    TECH:     'badge-tech',
  };
  return `<span class="news-tag ${map[tag] || ''}">${tag}</span>`;
}

/* articleHref: static news → internal article page; RSS → external URL */
function articleHref(a) {
  if (typeof STATIC_NEWS !== 'undefined') {
    const idx = STATIC_NEWS.indexOf(a);
    if (idx >= 0) return `article.html?idx=${idx}`;
  }
  // RSS article — pass via sessionStorage then open detail page
  return null; // handled in click handler below
}

function articleLink(a, innerHtml, extraClass = '') {
  const href = articleHref(a);
  if (href) {
    return `<a class="${extraClass}" href="${href}">${innerHtml}</a>`;
  }
  // RSS: open original in new tab
  return `<a class="${extraClass}" href="${a.link}" target="_blank" rel="noopener">${innerHtml}</a>`;
}

function newsCard(a) {
  const turkeyBorder = a.tag === 'TURKEY' ? ' turkey-card' : '';
  const href = articleHref(a) || a.link;
  const target = articleHref(a) ? '' : 'target="_blank" rel="noopener"';
  return `<div class="news-card${turkeyBorder}">
    <a href="${href}" ${target} style="display:block;text-decoration:none;color:inherit">
      <div class="news-card-img-wrap">
        <img class="news-card-img" src="${a.thumbnail}" alt="" loading="lazy"
             onerror="this.src='https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=400&q=60'"/>
        ${a.tag ? `<div class="card-tag-overlay">${tagBadge(a.tag)}</div>` : ''}
      </div>
    </a>
    <div class="news-card-body">
      <span class="news-card-source">${a.source}</span>
      <a class="news-card-title" href="${href}" ${target}>${a.title}</a>
      <p class="news-card-desc">${a.description}</p>
      <div class="news-card-meta">${timeAgo(a.pubDate)}</div>
    </div>
  </div>`;
}

function newsListItem(a) {
  const href = articleHref(a) || a.link;
  const target = articleHref(a) ? '' : 'target="_blank" rel="noopener"';
  return `<div class="news-list-item${a.tag === 'TURKEY' ? ' turkey-list' : ''}">
    <div class="news-list-thumb-wrap">
      <a href="${href}" ${target}>
        <img class="news-list-thumb" src="${a.thumbnail}" alt="" loading="lazy"
             onerror="this.src='https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=160&q=60'"/>
      </a>
    </div>
    <div class="news-list-body">
      <div class="news-list-source-row">
        <span class="news-list-source">${a.source}</span>
        ${tagBadge(a.tag)}
      </div>
      <a class="news-list-title" href="${href}" ${target}>${a.title}</a>
      <div class="news-list-meta">${timeAgo(a.pubDate)}</div>
    </div>
  </div>`;
}

// Source badges
function renderSourceBadges() {
  const sources = ['all', ...CFG.RSS_FEEDS.map(f => f.label)];
  const html = sources.map(s => {
    const label = s === 'all' ? (state.lang === 'en' ? 'All Sources' : 'Tüm Kaynaklar') : s;
    const cls   = state.source === s ? 'active' : '';
    return `<button class="source-badge ${cls}" data-source="${s}">${label}</button>`;
  }).join('');
  document.getElementById('sourceBadges').innerHTML = html;
}

// Last-update timestamp
function renderUpdated() {
  const now = new Date().toLocaleTimeString(state.lang === 'tr' ? 'tr-TR' : 'en-US', { hour: '2-digit', minute: '2-digit' });
  document.getElementById('lastUpdate').textContent = `${t('updated')} ${now}`;
}

/* ─── i18n APPLY ──────────────────────────────────────────── */
function applyTranslations() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.dataset.i18n;
    if (i18n[state.lang][key]) el.textContent = i18n[state.lang][key];
  });
  document.documentElement.lang = state.lang;
}

/* ─── FULL LOAD ───────────────────────────────────────────── */
async function loadAll() {
  if (state.loading) return;
  state.loading = true;
  document.getElementById('refreshBtn').classList.add('spinning');

  try {
    // Parallel data fetch
    const [coins, global, fg, gainers, _news] = await Promise.allSettled([
      fetchCryptoPrices(),
      fetchGlobalMarket(),
      fetchFearGreed(),
      fetchGainers(),
      fetchAllNews(),
    ]);

    if (coins.status === 'fulfilled') {
      renderTicker(coins.value);
      renderMarketBar(coins.value);
      renderCryptoList(coins.value);
    }
    if (global.status === 'fulfilled') renderGlobal(global.value);
    if (fg.status     === 'fulfilled') renderFearGreed(fg.value);
    if (gainers.status === 'fulfilled') renderGainers(gainers.value);

    if (_news.status === 'fulfilled' && state.allNews.length > 0) {
      const filtered = getFilteredNews();
      renderHero(filtered.slice(0, 3));
      renderNewsGrid(true);
      renderSourceBadges();
    } else {
      document.getElementById('newsGrid').innerHTML = `<div class="error-msg"><strong>Could not load news</strong><p>${t('no_news')}</p></div>`;
      document.getElementById('heroRow').innerHTML  = '';
    }

    renderUpdated();
  } catch (e) {
    console.error('loadAll error:', e);
  } finally {
    state.loading = false;
    document.getElementById('refreshBtn').classList.remove('spinning');
  }
}

// Refresh only prices (lighter)
async function refreshPrices() {
  try {
    const coins = await fetchCryptoPrices();
    renderTicker(coins);
    renderMarketBar(coins);
    renderCryptoList(coins);
    renderUpdated();
  } catch (e) { /* silent */ }
}

/* ─── EVENT LISTENERS ─────────────────────────────────────── */
document.getElementById('refreshBtn').addEventListener('click', loadAll);
document.getElementById('loadMoreBtn').addEventListener('click', () => {
  state.page++;
  renderNewsGrid(false);
});

// Language toggle
document.querySelectorAll('.lang-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    if (btn.dataset.lang === state.lang) return;
    state.lang = btn.dataset.lang;
    document.querySelectorAll('.lang-btn').forEach(b => b.classList.toggle('active', b.dataset.lang === state.lang));
    applyTranslations();
    // Re-render dynamic translated strings
    const fg = document.getElementById('fearGreed')._fgData;
    if (fg) renderFearGreed(fg);
    renderSourceBadges();
    renderUpdated();
  });
});

// Category nav
document.querySelectorAll('.nav-link[data-cat]').forEach(link => {
  link.addEventListener('click', e => {
    e.preventDefault();
    state.cat = link.dataset.cat;
    document.querySelectorAll('.nav-link[data-cat]').forEach(l => l.classList.toggle('active', l === link));
    const filtered = getFilteredNews();
    renderHero(filtered.slice(0, 3));
    renderNewsGrid(true);
  });
});

// Source filter (delegated)
document.getElementById('sourceBadges').addEventListener('click', e => {
  const btn = e.target.closest('.source-badge');
  if (!btn) return;
  state.source = btn.dataset.source;
  renderSourceBadges();
  const filtered = getFilteredNews();
  renderHero(filtered.slice(0, 3));
  renderNewsGrid(true);
});

/* ─── AUTO REFRESH ────────────────────────────────────────── */
let priceTimer;
function startAutoRefresh() {
  clearInterval(priceTimer);
  priceTimer = setInterval(refreshPrices, CFG.REFRESH_MS);
}

/* ─── INIT ────────────────────────────────────────────────── */
(async function init() {
  applyTranslations();
  await loadAll();
  startAutoRefresh();
})();
