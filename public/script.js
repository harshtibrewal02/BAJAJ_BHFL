/* ================================================================
   BFHL Hierarchy Analyzer — Frontend Logic
   ================================================================ */

const API_URL = '/bfhl';

const EXAMPLE_DATA = [
  'A->B', 'A->C', 'B->D', 'C->E', 'E->F',
  'X->Y', 'Y->Z', 'Z->X',
  'P->Q', 'Q->R',
  'G->H', 'G->H', 'G->I',
  'hello', '1->2', 'A->'
];

// ─── DOM References ───────────────────────────────────────────────
const inputEl       = document.getElementById('data-input');
const submitBtn     = document.getElementById('submit-btn');
const exampleBtn    = document.getElementById('example-btn');
const errorBanner   = document.getElementById('error-banner');
const errorText     = document.getElementById('error-text');
const resultsEl     = document.getElementById('results-section');
const hierarchyGrid = document.getElementById('hierarchies-grid');

// ─── Event Listeners ──────────────────────────────────────────────
exampleBtn.addEventListener('click', () => {
  inputEl.value = JSON.stringify(EXAMPLE_DATA, null, 2);
  inputEl.focus();
});

submitBtn.addEventListener('click', handleSubmit);

inputEl.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') handleSubmit();
});

// ─── Main Submit Handler ──────────────────────────────────────────
async function handleSubmit() {
  hideError();
  const raw = inputEl.value.trim();

  if (!raw) {
    showError('Please enter some node relationships to analyze.');
    return;
  }

  // Parse input
  let dataArr;
  try {
    dataArr = parseInput(raw);
  } catch (err) {
    showError(err.message);
    return;
  }

  // Call API
  setLoading(true);
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: dataArr }),
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.error || `Server responded with status ${res.status}`);
    }

    const json = await res.json();
    renderResults(json);
  } catch (err) {
    showError(err.message || 'Failed to reach the API. Please try again.');
  } finally {
    setLoading(false);
  }
}

// ─── Input Parsing ────────────────────────────────────────────────
function parseInput(raw) {
  // Try JSON array
  if (raw.startsWith('[')) {
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) throw new Error();
      return parsed;
    } catch {
      throw new Error('Invalid JSON. Expected an array like: ["A->B", "A->C"]');
    }
  }

  // Otherwise split by newlines and/or commas
  const items = raw.split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
  if (items.length === 0) {
    throw new Error('No entries found. Enter edges like A->B separated by newlines or commas.');
  }
  return items;
}

// ─── Render Results ───────────────────────────────────────────────
function renderResults(data) {
  // Identity
  document.getElementById('res-user').textContent  = data.user_id  || '—';
  document.getElementById('res-email').textContent = data.email_id || '—';
  document.getElementById('res-roll').textContent  = data.college_roll_number || '—';

  // Summary stats
  document.getElementById('stat-trees').textContent  = data.summary.total_trees;
  document.getElementById('stat-cycles').textContent = data.summary.total_cycles;
  document.getElementById('stat-root').textContent   = data.summary.largest_tree_root || '—';

  // Hierarchies
  hierarchyGrid.innerHTML = '';
  data.hierarchies.forEach((h, i) => {
    const card = document.createElement('div');
    card.className = `hierarchy-card glass-card anim-card ${h.has_cycle ? 'cycle-card' : 'tree-card'}`;
    card.style.setProperty('--delay', 3 + i * 0.5);

    const isCycle = !!h.has_cycle;

    let bodyHTML = '';
    if (isCycle) {
      bodyHTML = `
        <div class="cycle-empty">
          <span class="cycle-icon">🔄</span>
          Cycle detected — no tree structure available
        </div>`;
    } else {
      bodyHTML = `
        <div class="depth-info">Depth: <strong>${h.depth}</strong> nodes</div>
        <div class="tree-vis">${renderTree(h.tree, 0)}</div>`;
    }

    card.innerHTML = `
      <div class="hierarchy-header">
        <div class="hierarchy-root">
          <span class="root-label">Root</span>
          <span class="root-value">${h.root}</span>
        </div>
        <span class="hierarchy-badge ${isCycle ? 'badge-cycle' : 'badge-tree'}">
          ${isCycle ? '⟳ Cycle' : '🌳 Tree'}
        </span>
      </div>
      ${bodyHTML}
    `;

    hierarchyGrid.appendChild(card);
  });

  // Invalid entries
  const invalidList = document.getElementById('invalid-list');
  invalidList.innerHTML = renderTagList(data.invalid_entries, 'tag-invalid', 'None');

  // Duplicate edges
  const dupList = document.getElementById('duplicate-list');
  dupList.innerHTML = renderTagList(data.duplicate_edges, 'tag-duplicate', 'None');

  // Raw JSON
  document.getElementById('raw-json').textContent = JSON.stringify(data, null, 2);

  // Show section
  resultsEl.classList.remove('hidden');

  // Smooth scroll
  setTimeout(() => {
    resultsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 100);
}

// ─── Tree Renderer ────────────────────────────────────────────────
function renderTree(nodeObj, depth) {
  const entries = Object.entries(nodeObj);
  if (entries.length === 0) return '';

  let html = '<ul>';
  entries.forEach(([name, children]) => {
    const hasChildren = Object.keys(children).length > 0;
    const depthClass = `depth-${Math.min(depth, 3)}`;
    html += `<li class="${depthClass}">`;
    html += `<span class="tree-node-pill">${escapeHtml(name)}</span>`;
    if (hasChildren) {
      html += renderTree(children, depth + 1);
    }
    html += '</li>';
  });
  html += '</ul>';
  return html;
}

// ─── Tag List Renderer ────────────────────────────────────────────
function renderTagList(items, tagClass, emptyText) {
  if (!items || items.length === 0) {
    return `<span class="tag tag-none">${emptyText}</span>`;
  }
  return items.map(item =>
    `<span class="tag ${tagClass}">${escapeHtml(String(item))}</span>`
  ).join('');
}

// ─── Utilities ────────────────────────────────────────────────────
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function showError(msg) {
  errorText.textContent = msg;
  errorBanner.classList.remove('hidden');
}

function hideError() {
  errorBanner.classList.add('hidden');
}

function setLoading(on) {
  submitBtn.classList.toggle('loading', on);
  submitBtn.disabled = on;
}
