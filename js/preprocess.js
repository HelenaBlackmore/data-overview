document.addEventListener('DOMContentLoaded', () => {
  initMissingValues();
  initOutlierDetection();
  initFeatureScaling();
  initFeatureEngineering();
});

// ══════════════════════════════════════════════════════════════════
// 1. MISSING VALUES
// ══════════════════════════════════════════════════════════════════

// 15 rows from Iris with NaN introduced at specific positions
const DIRTY_ROWS = [
  { id:  0,  sl:  5.1, sw: null, pl:  1.4, pw:  0.2, sp: 'setosa'     },
  { id:  3,  sl: null, sw:  3.1, pl:  1.5, pw:  0.2, sp: 'setosa'     },
  { id:  7,  sl:  5.0, sw:  3.4, pl: null, pw:  0.2, sp: 'setosa'     },
  { id: 10,  sl:  5.4, sw:  3.7, pl:  1.5, pw: null, sp: 'setosa'     },
  { id: 18,  sl:  5.7, sw:  3.8, pl:  1.7, pw:  0.3, sp: 'setosa'     },  // clean
  { id: 24,  sl: null, sw:  3.4, pl:  1.9, pw:  0.2, sp: 'setosa'     },
  { id: 52,  sl:  6.9, sw: null, pl:  4.9, pw:  1.5, sp: 'versicolor' },
  { id: 60,  sl:  5.0, sw:  2.0, pl:  3.5, pw: null, sp: 'versicolor' },
  { id: 70,  sl:  5.9, sw:  3.2, pl:  4.8, pw:  1.8, sp: 'versicolor' }, // clean
  { id: 77,  sl:  6.7, sw:  3.0, pl: null, pw:  1.7, sp: 'versicolor' },
  { id: 83,  sl:  6.0, sw: null, pl:  5.1, pw:  1.6, sp: 'versicolor' },
  { id: 90,  sl:  5.5, sw:  2.5, pl:  4.0, pw:  1.3, sp: 'versicolor' }, // clean
  { id: 100, sl:  6.3, sw:  3.3, pl:  6.0, pw: null, sp: 'virginica'  },
  { id: 120, sl:  6.9, sw:  3.2, pl:  5.7, pw: null, sp: 'virginica'  },
  { id: 135, sl:  7.7, sw: null, pl:  6.1, pw:  2.3, sp: 'virginica'  },
];

const COLS = [
  { key: 'sl', label: 'Sepal L' },
  { key: 'sw', label: 'Sepal W' },
  { key: 'pl', label: 'Petal L' },
  { key: 'pw', label: 'Petal W' },
];

function computeFillValues() {
  const data = window.IRIS_DATA;
  const fill = {};
  COLS.forEach(({ key, label }) => {
    const field = { sl: 'sepal_length', sw: 'sepal_width', pl: 'petal_length', pw: 'petal_width' }[key];
    const vals = data.map(d => d[field]).sort((a, b) => a - b);
    const mid = Math.floor(vals.length / 2);
    fill[key] = {
      mean:   d3.mean(vals),
      median: vals.length % 2 === 0 ? (vals[mid - 1] + vals[mid]) / 2 : vals[mid],
      mode:   (() => {
        const counts = {};
        vals.forEach(v => { const k = v.toFixed(1); counts[k] = (counts[k] || 0) + 1; });
        return parseFloat(Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0]);
      })(),
    };
  });
  return fill;
}

function initMissingValues() {
  const fill = computeFillValues();
  const select = document.getElementById('impute-strategy');
  const explainer = document.getElementById('impute-explainer');

  const explainerText = {
    none:   'Missing values shown in <span style="color:#991B1B;font-weight:700;">red</span>. Select a strategy above to see how they\'re handled.',
    mean:   'Each missing value is replaced by the <strong>column mean</strong> (shown in green). Fast and simple, but pulled by outliers.',
    median: 'Each missing value is replaced by the <strong>column median</strong> (shown in green). More robust than mean when data is skewed.',
    mode:   'Each missing value is replaced by the <strong>most frequent value</strong> in that column (shown in green). Useful for near-integer measurements.',
    drop:   'Rows with <em>any</em> missing value are <strong>removed</strong>. Only 3 clean rows remain — a big loss when there are many missing rows.',
  };

  function renderTable(strategy) {
    const wrap = document.getElementById('missing-table-wrap');
    const statsEl = document.getElementById('missing-stats');
    explainer.innerHTML = explainerText[strategy] || '';

    let html = '<table class="missing-table"><thead><tr><th>#</th>';
    COLS.forEach(c => { html += `<th>${c.label}</th>`; });
    html += '<th>Species</th></tr></thead><tbody>';

    let missingCount = 0;
    let filledCount = 0;
    let droppedCount = 0;
    let shownRows = 0;

    DIRTY_ROWS.forEach(row => {
      const hasMissing = COLS.some(c => row[c.key] === null);
      if (strategy === 'drop' && hasMissing) { droppedCount++; return; }

      shownRows++;
      const rowClass = (strategy === 'drop' && hasMissing) ? ' class="dropped-row"' : '';
      html += `<tr${rowClass}><td style="color:var(--muted);font-size:.78rem;">${row.id}</td>`;

      COLS.forEach(c => {
        if (row[c.key] === null) {
          missingCount++;
          if (strategy === 'none') {
            html += `<td class="cell-nan">—</td>`;
          } else {
            const val = fill[c.key][strategy];
            filledCount++;
            html += `<td class="cell-filled">${val.toFixed(2)}</td>`;
          }
        } else {
          html += `<td>${row[c.key].toFixed(1)}</td>`;
        }
      });

      html += `<td class="td-species ${row.sp}">${row.sp.charAt(0).toUpperCase() + row.sp.slice(1)}</td>`;
      html += '</tr>';
    });

    html += '</tbody></table>';
    wrap.innerHTML = html;

    const total = DIRTY_ROWS.length;
    const totalMissing = DIRTY_ROWS.reduce((s, r) => s + COLS.filter(c => r[c.key] === null).length, 0);

    let statsHtml = `<strong>Total rows:</strong> ${total} &nbsp;·&nbsp; <strong>Missing values:</strong> ${totalMissing} across ${DIRTY_ROWS.filter(r => COLS.some(c => r[c.key] === null)).length} rows`;
    if (strategy === 'mean' || strategy === 'median' || strategy === 'mode') {
      statsHtml += `<br><span style="color:#065F46;">✓ After ${strategy} imputation: ${total} rows, 0 missing values (${filledCount} filled)</span>`;
    } else if (strategy === 'drop') {
      statsHtml += `<br><span style="color:#991B1B;">✗ After drop: ${shownRows} rows remain (${droppedCount} removed = ${Math.round(droppedCount/total*100)}% data loss)</span>`;
    }
    statsEl.innerHTML = statsHtml;
  }

  renderTable('none');
  select.addEventListener('change', () => renderTable(select.value));
}

// ══════════════════════════════════════════════════════════════════
// 2. OUTLIER DETECTION
// ══════════════════════════════════════════════════════════════════

let outlierMethod = 'zscore';

function initOutlierDetection() {
  const featureEl = document.getElementById('outlier-feature');
  const slider    = document.getElementById('outlier-slider');
  const threshVal = document.getElementById('outlier-thresh-val');
  const sliderLbl = document.getElementById('outlier-slider-label');
  const zBtn      = document.getElementById('outlier-zscore-btn');
  const iqrBtn    = document.getElementById('outlier-iqr-btn');

  function draw() {
    const feat = featureEl.value;
    const t    = parseFloat(slider.value);
    threshVal.textContent = t.toFixed(1);
    drawOutlierHistogram(feat, outlierMethod, t);
  }

  zBtn.addEventListener('click', () => {
    outlierMethod = 'zscore';
    zBtn.classList.add('active');
    iqrBtn.classList.remove('active');
    slider.min = 1.0; slider.max = 4.0; slider.step = 0.1;
    slider.value = 2.5;
    sliderLbl.innerHTML = 'Z-score threshold <span id="outlier-thresh-val">2.5</span>';
    draw();
  });

  iqrBtn.addEventListener('click', () => {
    outlierMethod = 'iqr';
    iqrBtn.classList.add('active');
    zBtn.classList.remove('active');
    slider.min = 0.5; slider.max = 3.0; slider.step = 0.1;
    slider.value = 1.5;
    sliderLbl.innerHTML = 'IQR multiplier (k) <span id="outlier-thresh-val">1.5</span>';
    draw();
  });

  slider.addEventListener('input', () => {
    document.getElementById('outlier-thresh-val').textContent = parseFloat(slider.value).toFixed(1);
    draw();
  });

  featureEl.addEventListener('change', draw);
  draw();
}

function drawOutlierHistogram(feat, method, threshold) {
  const container = document.getElementById('outlier-hist');
  container.innerHTML = '';

  const fieldMap = { sepal_length: 'sepal_length', sepal_width: 'sepal_width', petal_length: 'petal_length', petal_width: 'petal_width' };
  const field = fieldMap[feat];
  const vals = window.IRIS_DATA.map(d => d[field]);

  const mean = d3.mean(vals);
  const std  = d3.deviation(vals);
  const sorted = [...vals].sort((a, b) => a - b);
  const q1  = d3.quantile(sorted, 0.25);
  const q3  = d3.quantile(sorted, 0.75);
  const iqr = q3 - q1;

  let lower, upper;
  if (method === 'zscore') {
    lower = mean - threshold * std;
    upper = mean + threshold * std;
  } else {
    lower = q1 - threshold * iqr;
    upper = q3 + threshold * iqr;
  }

  const outlierVals = vals.filter(v => v < lower || v > upper);
  const cleanVals   = vals.filter(v => v >= lower && v <= upper);

  document.getElementById('outlier-count').textContent = outlierVals.length;
  document.getElementById('outlier-clean').textContent = cleanVals.length;
  document.getElementById('outlier-mean').textContent  = mean.toFixed(3);
  document.getElementById('outlier-std').textContent   = std.toFixed(3);

  if (method === 'zscore') {
    document.getElementById('outlier-bounds-label').textContent = `μ ± ${threshold.toFixed(1)}σ`;
    document.getElementById('outlier-bounds').textContent = `[${lower.toFixed(2)}, ${upper.toFixed(2)}]`;
  } else {
    document.getElementById('outlier-bounds-label').textContent = `Fences (k=${threshold.toFixed(1)})`;
    document.getElementById('outlier-bounds').textContent = `[${lower.toFixed(2)}, ${upper.toFixed(2)}]`;
  }

  const W = container.clientWidth || 480;
  const H = 200;
  const margin = { top: 12, right: 20, bottom: 36, left: 36 };
  const iw = W - margin.left - margin.right;
  const ih = H - margin.top - margin.bottom;

  const svg = d3.select(container).append('svg')
    .attr('viewBox', `0 0 ${W} ${H}`)
    .attr('preserveAspectRatio', 'xMidYMid meet')
    .style('width', '100%').style('height', 'auto');

  const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  const extent = d3.extent(vals);
  const xSc = d3.scaleLinear().domain([extent[0] - 0.15, extent[1] + 0.15]).range([0, iw]);

  const binner = d3.bin().domain(xSc.domain()).thresholds(16);
  const bins   = binner(vals);

  const ySc = d3.scaleLinear().domain([0, d3.max(bins, b => b.length)]).range([ih, 0]).nice();

  g.selectAll('rect.bar').data(bins).join('rect')
    .attr('class', 'bar')
    .attr('x',      b => xSc(b.x0) + 1)
    .attr('width',  b => Math.max(0, xSc(b.x1) - xSc(b.x0) - 2))
    .attr('y',      b => ySc(b.length))
    .attr('height', b => ih - ySc(b.length))
    .attr('fill',   b => b.some(v => v < lower || v > upper) ? '#EF4444' : '#6EE7B7')
    .attr('opacity', 0.85)
    .attr('rx', 2);

  // Fence lines
  [[lower, '#F59E0B'], [upper, '#F59E0B']].forEach(([v, color]) => {
    if (v >= xSc.domain()[0] && v <= xSc.domain()[1]) {
      g.append('line')
        .attr('x1', xSc(v)).attr('x2', xSc(v))
        .attr('y1', 0).attr('y2', ih)
        .attr('stroke', color).attr('stroke-width', 2)
        .attr('stroke-dasharray', '5,3');
    }
  });

  if (method === 'zscore') {
    g.append('line')
      .attr('x1', xSc(mean)).attr('x2', xSc(mean))
      .attr('y1', 0).attr('y2', ih)
      .attr('stroke', '#3B82F6').attr('stroke-width', 1.5)
      .attr('stroke-dasharray', '3,2');
  }

  g.append('g').attr('transform', `translate(0,${ih})`).call(
    d3.axisBottom(xSc).ticks(8).tickSizeOuter(0)
  ).call(el => el.select('.domain').attr('stroke', 'var(--border)'))
   .call(el => el.selectAll('text').style('font-size', '10px').style('fill', 'var(--muted)'));

  g.append('g').call(d3.axisLeft(ySc).ticks(4).tickSizeOuter(0))
   .call(el => el.select('.domain').attr('stroke', 'var(--border)'))
   .call(el => el.selectAll('text').style('font-size', '10px').style('fill', 'var(--muted)'));
}

// ══════════════════════════════════════════════════════════════════
// 3. FEATURE SCALING
// ══════════════════════════════════════════════════════════════════

let scaleMode = 'raw';
let scaleSvgG, scaleXSc, scaleBars, scaleAxis;
const SCALE_FEATURES = ['sepal_length', 'sepal_width', 'petal_length', 'petal_width'];
const SCALE_LABELS   = ['Sepal Length', 'Sepal Width', 'Petal Length', 'Petal Width'];

function initFeatureScaling() {
  const data = window.IRIS_DATA;

  // Compute stats per feature
  const stats = {};
  SCALE_FEATURES.forEach(f => {
    const vals = data.map(d => d[f]);
    const mean = d3.mean(vals);
    const std  = d3.deviation(vals);
    const min  = d3.min(vals);
    const max  = d3.max(vals);
    const stdVals  = vals.map(v => (v - mean) / std);
    const normVals = vals.map(v => (v - min) / (max - min));
    stats[f] = {
      raw:    { min, max, mean, std },
      std:    { min: d3.min(stdVals), max: d3.max(stdVals), mean: 0, std: 1 },
      minmax: { min: 0, max: 1, mean: d3.mean(normVals), std: d3.deviation(normVals) },
    };
  });

  const container = document.getElementById('scaling-chart');
  const W = container.clientWidth || 480;
  const H = 210;
  const margin = { top: 12, right: 20, bottom: 30, left: 110 };
  const iw = W - margin.left - margin.right;
  const ih = H - margin.top - margin.bottom;
  const rowH = ih / SCALE_FEATURES.length;

  const svg = d3.select(container).append('svg')
    .attr('viewBox', `0 0 ${W} ${H}`)
    .attr('preserveAspectRatio', 'xMidYMid meet')
    .style('width', '100%').style('height', 'auto');

  scaleSvgG = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  // Feature labels
  SCALE_FEATURES.forEach((f, i) => {
    scaleSvgG.append('text')
      .attr('x', -8).attr('y', i * rowH + rowH / 2)
      .attr('text-anchor', 'end').attr('dominant-baseline', 'middle')
      .style('font-size', '11px').style('fill', 'var(--text)').style('font-weight', '600')
      .text(SCALE_LABELS[i]);
  });

  // Axis (shared x)
  scaleXSc = d3.scaleLinear().domain([0, 8]).range([0, iw]);

  const axisG = scaleSvgG.append('g')
    .attr('class', 'scale-axis')
    .attr('transform', `translate(0,${ih})`);
  scaleAxis = d3.axisBottom(scaleXSc).ticks(8).tickSizeOuter(0);
  axisG.call(scaleAxis)
    .call(el => el.select('.domain').attr('stroke', 'var(--border)'))
    .call(el => el.selectAll('text').style('font-size', '10px').style('fill', 'var(--muted)'));

  const colors = ['#3B82F6', '#F97316', '#10B981', '#8B5CF6'];

  // Range bars
  scaleBars = scaleSvgG.selectAll('g.scale-row').data(SCALE_FEATURES).join('g')
    .attr('class', 'scale-row')
    .attr('transform', (f, i) => `translate(0,${i * rowH})`);

  scaleBars.append('rect').attr('class', 'range-bar')
    .attr('y', rowH * 0.2).attr('height', rowH * 0.6).attr('rx', 4)
    .attr('fill', (f, i) => colors[i]).attr('opacity', 0.75);

  // Mean tick
  scaleBars.append('line').attr('class', 'mean-tick')
    .attr('y1', rowH * 0.1).attr('y2', rowH * 0.9)
    .attr('stroke', (f, i) => colors[i]).attr('stroke-width', 2.5);

  // Value labels
  scaleBars.append('text').attr('class', 'min-label')
    .attr('y', rowH * 0.5 + 4).attr('text-anchor', 'end')
    .style('font-size', '9px').style('fill', 'var(--muted)');
  scaleBars.append('text').attr('class', 'max-label')
    .attr('y', rowH * 0.5 + 4).attr('text-anchor', 'start')
    .style('font-size', '9px').style('fill', 'var(--muted)');

  // Buttons
  const hints = {
    raw:    'Each bar shows the raw [min → max] range. Notice sepal_length (blue) stretches to 7.9 while petal_width (purple) only reaches 2.5.',
    std:    'After standardisation: all bars now span roughly −2.5 to +2.5. Features are directly comparable. The tick marks the mean (0).',
    minmax: 'After min-max scaling: all bars run from exactly 0 to 1. The tick marks the rescaled mean.',
  };

  function updateScaling(mode) {
    scaleMode = mode;
    ['raw', 'std', 'mm'].forEach(m => document.getElementById(`scale-${m}-btn`).classList.remove('active'));
    document.getElementById(`scale-${mode === 'minmax' ? 'mm' : mode}-btn`).classList.add('active');

    let xDomain;
    if (mode === 'raw')    xDomain = [0, 8.5];
    if (mode === 'std')    xDomain = [-3.2, 3.2];
    if (mode === 'minmax') xDomain = [-0.05, 1.1];

    scaleXSc.domain(xDomain);
    scaleSvgG.select('.scale-axis').transition().duration(500)
      .call(d3.axisBottom(scaleXSc).ticks(7).tickSizeOuter(0))
      .call(el => el.select('.domain').attr('stroke', 'var(--border)'))
      .call(el => el.selectAll('text').style('font-size', '10px').style('fill', 'var(--muted)'));

    scaleBars.select('.range-bar').transition().duration(500)
      .attr('x',     f => scaleXSc(stats[f][mode].min))
      .attr('width', f => Math.max(0, scaleXSc(stats[f][mode].max) - scaleXSc(stats[f][mode].min)));

    scaleBars.select('.mean-tick').transition().duration(500)
      .attr('x1', f => scaleXSc(stats[f][mode].mean))
      .attr('x2', f => scaleXSc(stats[f][mode].mean));

    scaleBars.select('.min-label').transition().duration(500)
      .attr('x', f => scaleXSc(stats[f][mode].min) - 3)
      .text(f => stats[f][mode].min.toFixed(mode === 'raw' ? 1 : 2));

    scaleBars.select('.max-label').transition().duration(500)
      .attr('x', f => scaleXSc(stats[f][mode].max) + 3)
      .text(f => stats[f][mode].max.toFixed(mode === 'raw' ? 1 : 2));

    document.getElementById('scaling-hint').textContent = hints[mode];
    renderScalingStatsTable(stats, mode);
  }

  document.getElementById('scale-raw-btn').addEventListener('click', () => updateScaling('raw'));
  document.getElementById('scale-std-btn').addEventListener('click', () => updateScaling('std'));
  document.getElementById('scale-mm-btn').addEventListener('click',  () => updateScaling('minmax'));

  updateScaling('raw');
}

function renderScalingStatsTable(stats, mode) {
  const el = document.getElementById('scaling-stats-table');
  const fmt = v => v.toFixed(mode === 'raw' ? 2 : 3);
  let html = `<table class="stats-table" style="font-size:.78rem; width:100%;">
    <thead><tr>
      <th>Feature</th><th>Min</th><th>Mean</th><th>Max</th><th>Std</th>
    </tr></thead><tbody>`;
  SCALE_FEATURES.forEach((f, i) => {
    const s = stats[f][mode];
    html += `<tr>
      <td style="font-weight:600; color:var(--text);">${SCALE_LABELS[i]}</td>
      <td>${fmt(s.min)}</td><td>${fmt(s.mean)}</td><td>${fmt(s.max)}</td><td>${fmt(s.std)}</td>
    </tr>`;
  });
  html += '</tbody></table>';
  el.innerHTML = html;
}

// ══════════════════════════════════════════════════════════════════
// 4. FEATURE ENGINEERING
// ══════════════════════════════════════════════════════════════════

// Attach engineered features to each data point (once)
function buildEngineeredData() {
  return window.IRIS_DATA.map(d => ({
    ...d,
    petal_area:       d.petal_length * d.petal_width,
    sepal_area:       d.sepal_length * d.sepal_width,
    petal_ratio:      d.petal_length / d.petal_width,
    sepal_petal_diff: d.sepal_length - d.petal_length,
  }));
}

const FE_LABELS = {
  sepal_length:      'Sepal Length',
  sepal_width:       'Sepal Width',
  petal_length:      'Petal Length',
  petal_width:       'Petal Width',
  petal_area:        'Petal Area (L × W)',
  sepal_area:        'Sepal Area (L × W)',
  petal_ratio:       'Petal Ratio (L / W)',
  sepal_petal_diff:  'Sepal − Petal Length',
};

const FE_HINTS = {
  'sepal_area,petal_area': '💡 Petal Area creates clean clusters. Setosa petals are tiny (0.2–0.8 cm²); virginica is large (8–15 cm²).',
  'petal_length,petal_area': '💡 Petal Area amplifies the signal already in petal length — species boundaries become more stretched.',
  'petal_ratio,petal_area': '💡 A powerful combination: area captures size, ratio captures shape. The three species form nearly non-overlapping clouds.',
};

let feData, feSvg, feXSc, feYSc, feDots, feXAxis, feYAxis, feXLabel, feYLabel;
const feTooltip = document.getElementById('iris-tooltip');

function initFeatureEngineering() {
  feData = buildEngineeredData();

  const xSel = document.getElementById('fe-x');
  const ySel = document.getElementById('fe-y');

  const container = document.getElementById('fe-scatter');
  const W = container.clientWidth || 480;
  const H = 320;
  const margin = { top: 20, right: 20, bottom: 50, left: 55 };
  const iw = W - margin.left - margin.right;
  const ih = H - margin.top - margin.bottom;

  feSvg = d3.select(container).append('svg')
    .attr('viewBox', `0 0 ${W} ${H}`)
    .attr('preserveAspectRatio', 'xMidYMid meet')
    .style('width', '100%').style('height', 'auto');

  const g = feSvg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
  g.append('rect').attr('width', iw).attr('height', ih).attr('fill', '#F8FAFF').attr('rx', 6);

  feXSc = d3.scaleLinear().range([0, iw]);
  feYSc = d3.scaleLinear().range([ih, 0]);

  feXAxis = g.append('g').attr('transform', `translate(0,${ih})`);
  feYAxis = g.append('g');
  feXLabel = g.append('text').attr('x', iw / 2).attr('y', ih + 42)
    .attr('text-anchor', 'middle').style('font-size', '11px').style('fill', 'var(--muted)');
  feYLabel = g.append('text')
    .attr('transform', `translate(-44,${ih / 2}) rotate(-90)`)
    .attr('text-anchor', 'middle').style('font-size', '11px').style('fill', 'var(--muted)');

  feDots = g.selectAll('circle').data(feData).join('circle')
    .attr('r', 4).attr('opacity', 0.72)
    .attr('fill', d => window.IRIS_COLORS[d.species])
    .attr('stroke', 'white').attr('stroke-width', 0.5)
    .on('mousemove', (event, d) => {
      const xField = xSel.value;
      const yField = ySel.value;
      feTooltip.style.display = 'block';
      feTooltip.style.left    = (event.clientX + 14) + 'px';
      feTooltip.style.top     = (event.clientY - 14) + 'px';
      document.getElementById('tt-species').textContent = d.species.charAt(0).toUpperCase() + d.species.slice(1);
      document.getElementById('tt-species').className = 'tt-species ' + d.species;
      document.getElementById('tt-sl').textContent = `${FE_LABELS[xField]}: ${d[xField].toFixed(3)}`;
      document.getElementById('tt-sw').textContent = `${FE_LABELS[yField]}: ${d[yField].toFixed(3)}`;
      document.getElementById('tt-pl').textContent = `petal_length: ${d.petal_length.toFixed(1)}`;
      document.getElementById('tt-pw').textContent = `petal_width: ${d.petal_width.toFixed(1)}`;
    })
    .on('mouseleave', () => { feTooltip.style.display = 'none'; });

  function updateFEScatter() {
    const xField = xSel.value;
    const yField = ySel.value;

    const xExt = d3.extent(feData, d => d[xField]);
    const yExt = d3.extent(feData, d => d[yField]);
    const xPad = (xExt[1] - xExt[0]) * 0.06;
    const yPad = (yExt[1] - yExt[0]) * 0.06;

    feXSc.domain([xExt[0] - xPad, xExt[1] + xPad]);
    feYSc.domain([yExt[0] - yPad, yExt[1] + yPad]);

    feXAxis.transition().duration(400)
      .call(d3.axisBottom(feXSc).ticks(6).tickSizeOuter(0))
      .call(el => el.select('.domain').attr('stroke', 'var(--border)'))
      .call(el => el.selectAll('text').style('font-size', '10px').style('fill', 'var(--muted)'));
    feYAxis.transition().duration(400)
      .call(d3.axisLeft(feYSc).ticks(5).tickSizeOuter(0))
      .call(el => el.select('.domain').attr('stroke', 'var(--border)'))
      .call(el => el.selectAll('text').style('font-size', '10px').style('fill', 'var(--muted)'));

    feXLabel.text(FE_LABELS[xField]);
    feYLabel.text(FE_LABELS[yField]);

    feDots.transition().duration(400)
      .attr('cx', d => feXSc(d[xField]))
      .attr('cy', d => feYSc(d[yField]));

    const hintKey = [xField, yField].sort().join(',');
    const altKey  = [yField, xField].sort().join(',');
    const hint = FE_HINTS[hintKey] || FE_HINTS[altKey] ||
      `Showing <strong>${FE_LABELS[xField]}</strong> vs <strong>${FE_LABELS[yField]}</strong>. Switch axes to explore how different features separate the species.`;
    document.getElementById('fe-hint').innerHTML = hint;
  }

  xSel.addEventListener('change', updateFEScatter);
  ySel.addEventListener('change', updateFEScatter);
  updateFEScatter();
}
