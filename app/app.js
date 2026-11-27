// DealBeacon's finder: renders the checked deal board, with search and
// filters by category, store and discount, sorting, and a page per deal.
//
//   #/            the board, with search + filters
//   #/deal/<id>   one deal, with its full check record
//
// window.__shotReady is false while a page renders and true once it is on
// screen, so a screenshot script knows when to capture.

import { deals, META } from './data.js';

const VERDICT_LABEL = {
  'new-low': '★ New low',
  strong: 'Strong deal',
  routine: 'Routine sale',
};

const app = document.getElementById('app');
const searchInput = document.getElementById('search');
const categorySelect = document.getElementById('category');
const storeSelect = document.getElementById('store');
const discountSelect = document.getElementById('discount');
const sortSelect = document.getElementById('sort');
const newLowsOnly = document.getElementById('newlows');
const resultCount = document.getElementById('result-count');

function money(amount) {
  return '$' + amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function discountPct(deal) {
  return Math.round((1 - deal.price / deal.was) * 100);
}

function saving(deal) {
  return deal.was - deal.price;
}

function checkedLabel(iso) {
  const date = new Date(iso);
  return date.toLocaleString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC',
  }) + ' UTC';
}

function uniqueSorted(values) {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b));
}

function fillSelects() {
  for (const category of uniqueSorted(deals.map((d) => d.category))) {
    const option = document.createElement('option');
    option.value = category;
    option.textContent = category;
    categorySelect.appendChild(option);
  }
  for (const store of uniqueSorted(deals.map((d) => d.store))) {
    const option = document.createElement('option');
    option.value = store;
    option.textContent = store;
    storeSelect.appendChild(option);
  }
}

function fillStats() {
  const maxPct = Math.max(...deals.map(discountPct));
  const totalSaving = deals.reduce((sum, deal) => sum + saving(deal), 0);
  document.getElementById('stat-deals').textContent = String(deals.length);
  document.getElementById('stat-stores').textContent = String(new Set(deals.map((d) => d.store)).size);
  document.getElementById('stat-max').textContent = maxPct + '% off';
  document.getElementById('stat-savings').textContent = money(totalSaving);
}

function applyFilters(list) {
  const query = searchInput.value.trim().toLowerCase();
  const category = categorySelect.value;
  const store = storeSelect.value;
  const minDiscount = Number(discountSelect.value);
  const onlyNewLows = newLowsOnly.checked;
  const filtered = list.filter((deal) => {
    if (category && deal.category !== category) return false;
    if (store && deal.store !== store) return false;
    if (discountPct(deal) < minDiscount) return false;
    if (onlyNewLows && deal.verdict !== 'new-low') return false;
    if (query) {
      const haystack = `${deal.title} ${deal.store} ${deal.category} ${deal.verdict}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
  const sort = sortSelect.value;
  const by = {
    discount: (a, b) => discountPct(b) - discountPct(a),
    saving: (a, b) => saving(b) - saving(a),
    'price-asc': (a, b) => a.price - b.price,
    'price-desc': (a, b) => b.price - a.price,
    name: (a, b) => a.title.localeCompare(b.title),
  }[sort];
  return filtered.sort(by);
}

function cardHtml(deal) {
  const pct = discountPct(deal);
  return `<li class="deal">
    <div class="deal-top">
      <span class="store-badge">${deal.store}</span>
      <span class="category">${deal.category}</span>
    </div>
    <h3><a href="#/deal/${deal.id}">${deal.title}</a></h3>
    <div class="price-row">
      <span class="price-now">${money(deal.price)}</span>
      <span class="price-was">${money(deal.was)}</span>
      <span class="price-off">${pct}% off</span>
    </div>
    <span class="verdict ${deal.verdict}">${VERDICT_LABEL[deal.verdict]}</span>
    <p class="verdict-note">${deal.note}</p>
    <p class="checked-line">Checked ${checkedLabel(deal.checked)} · ${deal.source}</p>
    <a class="store-link" href="${deal.url}" target="_blank" rel="noopener">View at ${deal.store} ↗</a>
  </li>`;
}

function applyQueryPresets() {
  // Shareable filtered views: ?q=airpods&category=Audio&store=Target
  // &discount=50&newlows=1&sort=saving — handy for linking a slice of the
  // board, and how the screenshots show a filter in action.
  const params = new URLSearchParams(location.search);
  if (params.get('q')) searchInput.value = params.get('q');
  if (params.get('category')) categorySelect.value = params.get('category');
  if (params.get('store')) storeSelect.value = params.get('store');
  if (params.get('discount')) discountSelect.value = params.get('discount');
  if (params.get('sort')) sortSelect.value = params.get('sort');
  if (params.get('newlows') === '1') newLowsOnly.checked = true;
}

function renderList() {
  const shown = applyFilters(deals);
  document.title = 'DealBeacon — Black Friday Deal Finder 2026';
  resultCount.textContent = shown.length === deals.length
    ? `Showing all ${deals.length} deals, checked ${META.checkedDay}.`
    : `Showing ${shown.length} of ${deals.length} deals.`;
  if (shown.length === 0) {
    app.innerHTML = `<p class="empty">No deals match those filters. Try clearing the search or lowering the minimum discount.</p>`;
    return;
  }
  app.innerHTML = `<ul class="deals">${shown.map(cardHtml).join('')}</ul>`;
}

function renderDetail(id) {
  const deal = deals.find((d) => d.id === id);
  if (!deal) {
    document.title = 'Deal not found | DealBeacon';
    app.innerHTML = `<p class="empty notfound">That deal is not on the board. <a href="#/">Back to all deals</a>.</p>`;
    return;
  }
  const pct = discountPct(deal);
  document.title = `${deal.title} | DealBeacon`;
  app.innerHTML = `<article class="detail">
    <a class="back" href="#/">← All ${deals.length} deals</a>
    <div class="deal-top">
      <span class="store-badge">${deal.store}</span>
      <span class="category">${deal.category}</span>
    </div>
    <h1>${deal.title}</h1>
    <p class="meta-line">${deal.category} · sold by ${deal.store}</p>
    <div class="price-row">
      <span class="price-now">${money(deal.price)}</span>
      <span class="price-was">${money(deal.was)}</span>
      <span class="price-off">${pct}% off</span>
    </div>
    <p class="saving-line">You save ${money(saving(deal))} (${pct}% off the usual price).</p>
    <p><span class="verdict ${deal.verdict}">${VERDICT_LABEL[deal.verdict]}</span></p>
    <p class="verdict-note">${deal.note}</p>
    <dl>
      <div><dt>Price checked</dt><dd>${checkedLabel(deal.checked)}</dd></div>
      <div><dt>Where it was read</dt><dd>${deal.source}</dd></div>
      <div><dt>Sale price</dt><dd>${money(deal.price)}</dd></div>
      <div><dt>Usual price</dt><dd>${money(deal.was)}</dd></div>
      <div><dt>Discount</dt><dd>${pct}% off — ${money(saving(deal))} saved</dd></div>
    </dl>
    <a class="store-link" href="${deal.url}" target="_blank" rel="noopener">View at ${deal.store} ↗</a>
  </article>`;
}

function render() {
  window.__shotReady = false;
  const match = location.hash.match(/^#\/deal\/([^/?]+)/);
  if (match) {
    renderDetail(decodeURIComponent(match[1]));
  } else {
    renderList();
  }
  window.scrollTo(0, 0);
  window.__shotReady = true;
}

for (const control of [searchInput, categorySelect, storeSelect, discountSelect, sortSelect, newLowsOnly]) {
  control.addEventListener('input', () => {
    if (!location.hash.startsWith('#/deal/')) renderList();
  });
}

fillSelects();
applyQueryPresets();
fillStats();
window.addEventListener('hashchange', render);
render();
