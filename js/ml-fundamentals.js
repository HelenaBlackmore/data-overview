/* ml-fundamentals.js */

/* ── Utilities ──────────────────────────────────────────────────────── */

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function seededShuffle(arr, rng) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function gaussElim(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let maxR = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[maxR][col])) maxR = r;
    [M[col], M[maxR]] = [M[maxR], M[col]];
    if (Math.abs(M[col][col]) < 1e-14) continue;
    for (let r = col + 1; r < n; r++) {
      const f = M[r][col] / M[col][col];
      for (let k = col; k <= n; k++) M[r][k] -= f * M[col][k];
    }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    if (Math.abs(M[i][i]) < 1e-14) { x[i] = 0; continue; }
    x[i] = M[i][n] / M[i][i];
    for (let j = i - 1; j >= 0; j--) M[j][n] -= M[j][i] * x[i];
  }
  return x;
}

// Polynomial fit in normalised space x∈[-1,1]; lambda = L2 regularisation
function polyFit(xs, ys, degree, lambda = 1e-10) {
  const d = degree + 1;
  const XtX = Array.from({ length: d }, () => new Array(d).fill(0));
  const Xty = new Array(d).fill(0);
  for (let k = 0; k < xs.length; k++) {
    const pw = []; let xp = 1;
    for (let i = 0; i < d; i++) { pw.push(xp); xp *= xs[k]; }
    for (let i = 0; i < d; i++) {
      Xty[i] += pw[i] * ys[k];
      for (let j = 0; j < d; j++) XtX[i][j] += pw[i] * pw[j];
    }
  }
  for (let i = 0; i < d; i++) XtX[i][i] += lambda;
  return gaussElim(XtX, Xty);
}

function polyEval(c, x) {
  let v = 0, xp = 1;
  for (const ci of c) { v += ci * xp; xp *= x; }
  return v;
}

function mse(ys, preds) {
  return ys.reduce((s, y, i) => s + (y - preds[i]) ** 2, 0) / ys.length;
}

// Normalise x: [0,1] → [-1,1]
const norm = x => 2 * x - 1;

/* ── KNN classifier (normalised features) ───────────────────────────── */

function knnAccuracy(trainIdx, testIdx, k = 3) {
  const feats = ['sepal_length', 'sepal_width', 'petal_length', 'petal_width'];
  const means = feats.map(f => trainIdx.reduce((s, i) => s + IRIS_DATA[i][f], 0) / trainIdx.length);
  const stds  = feats.map((f, j) => {
    const v = trainIdx.reduce((s, i) => s + (IRIS_DATA[i][f] - means[j]) ** 2, 0) / trainIdx.length;
    return Math.sqrt(v) || 1;
  });
  const vec = idx => feats.map((f, j) => (IRIS_DATA[idx][f] - means[j]) / stds[j]);
  const trainVecs = trainIdx.map(vec);

  let correct = 0;
  for (const ti of testIdx) {
    const tv = vec(ti);
    const dists = trainVecs.map((trv, tri) => ({
      dist: trv.reduce((s, x, j) => s + (x - tv[j]) ** 2, 0),
      label: IRIS_DATA[trainIdx[tri]].species
    }));
    dists.sort((a, b) => a.dist - b.dist);
    const counts = {};
    for (const { label } of dists.slice(0, k)) counts[label] = (counts[label] || 0) + 1;
    const pred = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
    if (pred === IRIS_DATA[ti].species) correct++;
  }
  return correct / testIdx.length;
}

/* ── 1. INTRO SCATTER ───────────────────────────────────────────────── */

function initIntroScatter() {
  const el = document.getElementById('intro-scatter');
  const W = el.offsetWidth || 480, H = 260;
  const m = { top: 10, right: 12, bottom: 38, left: 44 };
  const w = W - m.left - m.right, h = H - m.top - m.bottom;

  const svg = d3.select('#intro-scatter').append('svg').attr('width', W).attr('height', H);
  const g = svg.append('g').attr('transform', `translate(${m.left},${m.top})`);

  const xS = d3.scaleLinear().domain([0.8, 7.2]).range([0, w]);
  const yS = d3.scaleLinear().domain([-0.05, 2.65]).range([h, 0]);
  const col = { setosa: '#2563EB', versicolor: '#F97316', virginica: '#10B981' };

  g.append('g').attr('transform', `translate(0,${h})`)
    .call(d3.axisBottom(xS).ticks(6).tickSize(-h))
    .call(ax => { ax.select('.domain').remove(); ax.selectAll('.tick line').attr('stroke', '#E2E8F0'); });
  g.append('g').call(d3.axisLeft(yS).ticks(5).tickSize(-w))
    .call(ax => { ax.select('.domain').remove(); ax.selectAll('.tick line').attr('stroke', '#E2E8F0'); });

  g.append('text').attr('x', w / 2).attr('y', h + 30).attr('text-anchor', 'middle')
    .attr('fill', '#64748B').attr('font-size', 11).text('Petal Length (cm)');
  g.append('text').attr('transform', 'rotate(-90)').attr('x', -h / 2).attr('y', -34)
    .attr('text-anchor', 'middle').attr('fill', '#64748B').attr('font-size', 11).text('Petal Width (cm)');

  const tooltip = document.getElementById('ml-tooltip');
  g.selectAll('circle').data(IRIS_DATA).enter().append('circle')
    .attr('cx', d => xS(d.petal_length)).attr('cy', d => yS(d.petal_width))
    .attr('r', 4.5).attr('fill', d => col[d.species]).attr('fill-opacity', 0.72)
    .attr('stroke', d => col[d.species]).attr('stroke-width', 0.8)
    .on('mousemove', (event, d) => {
      tooltip.style.display = 'block';
      tooltip.style.left = (event.clientX + 14) + 'px';
      tooltip.style.top  = (event.clientY - 28) + 'px';
      tooltip.innerHTML = `<div style="font-weight:700;color:${col[d.species]};margin-bottom:.2rem">${d.species}</div>
        Petal L: <b>${d.petal_length}</b> · Petal W: <b>${d.petal_width}</b>`;
    })
    .on('mouseleave', () => { tooltip.style.display = 'none'; });

  // Legend
  let lx = 0;
  for (const [sp, c] of Object.entries(col)) {
    svg.append('circle').attr('cx', m.left + lx + 5).attr('cy', 8).attr('r', 5).attr('fill', c).attr('fill-opacity', 0.8);
    svg.append('text').attr('x', m.left + lx + 14).attr('y', 12).attr('fill', '#374151').attr('font-size', 11)
      .text(sp[0].toUpperCase() + sp.slice(1));
    lx += 82;
  }
}

/* ── 2. BIAS-VARIANCE ───────────────────────────────────────────────── */

let bvTrainX, bvTrainY, bvTestX, bvTestY, bvAllErrors;
let bvCurvePath, bvDegLineX1, bvDegCircle, bvErrYS;

function initBVData() {
  const rng = mulberry32(42);
  const raw = Array.from({ length: 30 }, () => ({ x: rng(), y: 0 }));
  raw.forEach(p => { p.y = Math.sin(2 * Math.PI * p.x) + (rng() - 0.5) * 0.65; });
  const idx = seededShuffle(raw.map((_, i) => i), mulberry32(123));
  const split = 21;
  bvTrainX = idx.slice(0, split).map(i => raw[i].x);
  bvTrainY = idx.slice(0, split).map(i => raw[i].y);
  bvTestX  = idx.slice(split).map(i => raw[i].x);
  bvTestY  = idx.slice(split).map(i => raw[i].y);

  bvAllErrors = [];
  for (let deg = 1; deg <= 9; deg++) {
    const nx = bvTrainX.map(norm), nx2 = bvTestX.map(norm);
    const c = polyFit(nx, bvTrainY, deg);
    bvAllErrors.push({
      deg,
      trainErr: mse(bvTrainY, nx.map(x => polyEval(c, x))),
      testErr:  mse(bvTestY,  nx2.map(x => polyEval(c, x)))
    });
  }
}

function initBVScatter() {
  const el = document.getElementById('bv-scatter');
  const W = el.offsetWidth || 480, H = 250;
  const m = { top: 10, right: 10, bottom: 36, left: 42 };
  const w = W - m.left - m.right, h = H - m.top - m.bottom;

  const svg = d3.select('#bv-scatter').append('svg').attr('width', W).attr('height', H);
  const g = svg.append('g').attr('transform', `translate(${m.left},${m.top})`);

  const xS = d3.scaleLinear().domain([-0.04, 1.04]).range([0, w]);
  const yS = d3.scaleLinear().domain([-2.1, 2.1]).range([h, 0]);
  svg._xS = xS; svg._yS = yS; svg._w = w; svg._h = h; svg._g = g;
  window._bvSvg = svg;

  g.append('g').attr('transform', `translate(0,${h})`)
    .call(d3.axisBottom(xS).ticks(6).tickSize(-h))
    .call(ax => { ax.select('.domain').remove(); ax.selectAll('.tick line').attr('stroke', '#E2E8F0'); });
  g.append('g').call(d3.axisLeft(yS).ticks(5).tickSize(-w))
    .call(ax => { ax.select('.domain').remove(); ax.selectAll('.tick line').attr('stroke', '#E2E8F0'); });
  g.append('text').attr('x', w / 2).attr('y', h + 28).attr('text-anchor', 'middle')
    .attr('fill', '#64748B').attr('font-size', 10).text('x');
  g.append('text').attr('transform', 'rotate(-90)').attr('x', -h / 2).attr('y', -32)
    .attr('text-anchor', 'middle').attr('fill', '#64748B').attr('font-size', 10).text('y');

  // True function (dashed)
  const trueXs = d3.range(0, 1.005, 0.005);
  g.append('path').datum(trueXs)
    .attr('d', d3.line().x(x => xS(x)).y(x => yS(Math.sin(2 * Math.PI * x))))
    .attr('fill', 'none').attr('stroke', '#CBD5E1').attr('stroke-width', 1.5).attr('stroke-dasharray', '5,3');

  // Fitted curve
  bvCurvePath = g.append('path').attr('fill', 'none').attr('stroke', '#4F46E5').attr('stroke-width', 2.5);

  // Test dots
  g.selectAll('.bv-test').data(bvTestX).enter().append('circle').attr('class', 'bv-test')
    .attr('cx', (_, i) => xS(bvTestX[i])).attr('cy', (_, i) => yS(bvTestY[i]))
    .attr('r', 5).attr('fill', '#F97316').attr('fill-opacity', 0.78).attr('stroke', '#EA580C').attr('stroke-width', 1);

  // Train dots (on top)
  g.selectAll('.bv-train').data(bvTrainX).enter().append('circle').attr('class', 'bv-train')
    .attr('cx', (_, i) => xS(bvTrainX[i])).attr('cy', (_, i) => yS(bvTrainY[i]))
    .attr('r', 5).attr('fill', '#2563EB').attr('fill-opacity', 0.78).attr('stroke', '#1D4ED8').attr('stroke-width', 1);

  // Tiny legend
  const lg = svg.append('g').attr('transform', `translate(${m.left + 6},${m.top + 4})`);
  lg.append('circle').attr('cx', 5).attr('cy', 5).attr('r', 4).attr('fill', '#2563EB').attr('fill-opacity', 0.8);
  lg.append('text').attr('x', 13).attr('y', 9).attr('fill', '#374151').attr('font-size', 10).text('Train');
  lg.append('circle').attr('cx', 55).attr('cy', 5).attr('r', 4).attr('fill', '#F97316').attr('fill-opacity', 0.8);
  lg.append('text').attr('x', 63).attr('y', 9).attr('fill', '#374151').attr('font-size', 10).text('Test');
  lg.append('line').attr('x1', 105).attr('x2', 121).attr('y1', 5).attr('y2', 5)
    .attr('stroke', '#CBD5E1').attr('stroke-width', 1.5).attr('stroke-dasharray', '4,2');
  lg.append('text').attr('x', 125).attr('y', 9).attr('fill', '#374151').attr('font-size', 10).text('True fn');
}

function initBVErrorChart() {
  const el = document.getElementById('bv-error-chart');
  const W = el.offsetWidth || 340, H = 175;
  const m = { top: 12, right: 14, bottom: 34, left: 46 };
  const w = W - m.left - m.right, h = H - m.top - m.bottom;

  const svg = d3.select('#bv-error-chart').append('svg').attr('width', W).attr('height', H);
  const g = svg.append('g').attr('transform', `translate(${m.left},${m.top})`);

  const maxE = d3.max(bvAllErrors, d => Math.max(d.trainErr, d.testErr));
  const xS = d3.scaleLinear().domain([1, 9]).range([0, w]);
  const yS = d3.scaleLinear().domain([0, maxE * 1.12]).range([h, 0]);
  bvErrYS = yS;
  window._bvErrXS = xS; window._bvErrG = g; window._bvErrYS = yS;

  g.append('g').attr('transform', `translate(0,${h})`)
    .call(d3.axisBottom(xS).ticks(9).tickFormat(d3.format('d')))
    .call(ax => ax.select('.domain').attr('stroke', '#E2E8F0'));
  g.append('g').call(d3.axisLeft(yS).ticks(4))
    .call(ax => ax.select('.domain').attr('stroke', '#E2E8F0'));
  g.append('text').attr('x', w / 2).attr('y', h + 26).attr('text-anchor', 'middle')
    .attr('fill', '#64748B').attr('font-size', 10).text('Polynomial Degree');
  g.append('text').attr('transform', 'rotate(-90)').attr('x', -h / 2).attr('y', -38)
    .attr('text-anchor', 'middle').attr('fill', '#64748B').attr('font-size', 10).text('MSE');

  const mkLine = key => d3.line().x(d => xS(d.deg)).y(d => yS(d[key])).curve(d3.curveCatmullRom);
  g.append('path').datum(bvAllErrors).attr('d', mkLine('trainErr'))
    .attr('fill', 'none').attr('stroke', '#2563EB').attr('stroke-width', 2);
  g.append('path').datum(bvAllErrors).attr('d', mkLine('testErr'))
    .attr('fill', 'none').attr('stroke', '#DC2626').attr('stroke-width', 2);

  g.selectAll('.etr').data(bvAllErrors).enter().append('circle').attr('class', 'etr')
    .attr('cx', d => xS(d.deg)).attr('cy', d => yS(d.trainErr)).attr('r', 3).attr('fill', '#2563EB');
  g.selectAll('.ete').data(bvAllErrors).enter().append('circle').attr('class', 'ete')
    .attr('cx', d => xS(d.deg)).attr('cy', d => yS(d.testErr)).attr('r', 3).attr('fill', '#DC2626');

  bvDegLineX1 = g.append('line').attr('stroke', '#4F46E5').attr('stroke-width', 1.5)
    .attr('stroke-dasharray', '3,2').attr('y1', 0).attr('y2', h);
  bvDegCircle = g.append('circle').attr('r', 7).attr('fill', 'none')
    .attr('stroke', '#4F46E5').attr('stroke-width', 2);

  // Legend
  const lg = g.append('g').attr('transform', `translate(${w - 100},0)`);
  lg.append('line').attr('x2', 14).attr('y1', 6).attr('y2', 6).attr('stroke', '#2563EB').attr('stroke-width', 2);
  lg.append('text').attr('x', 18).attr('y', 10).attr('fill', '#374151').attr('font-size', 10).text('Train');
  lg.append('line').attr('x2', 14).attr('y1', 22).attr('y2', 22).attr('stroke', '#DC2626').attr('stroke-width', 2);
  lg.append('text').attr('x', 18).attr('y', 26).attr('fill', '#374151').attr('font-size', 10).text('Test');
}

function updateBV(degree) {
  const svg = window._bvSvg;
  const xS = svg._xS, yS = svg._yS;
  const coeffs = polyFit(bvTrainX.map(norm), bvTrainY, degree);
  const curveXs = d3.range(0, 1.005, 0.005);
  bvCurvePath.attr('d', d3.line()
    .x(x => xS(x)).y(x => yS(Math.max(-2.2, Math.min(2.2, polyEval(coeffs, norm(x))))))(curveXs));

  const mx = window._bvErrXS(degree);
  const { trainErr, testErr } = bvAllErrors[degree - 1];
  bvDegLineX1.attr('x1', mx).attr('x2', mx);
  bvDegCircle.attr('cx', mx).attr('cy', window._bvErrYS(testErr));

  const zone = degree <= 2 ? 'underfit' : degree >= 6 ? 'overfit' : 'balanced';
  const zoneLabel = { underfit: 'High Bias — Underfitting', balanced: '✓ Good Balance', overfit: 'High Variance — Overfitting' };
  const zoneColor = { underfit: '#DC2626', balanced: '#059669', overfit: '#D97706' };
  document.getElementById('bv-status-card').innerHTML = `
    <div class="bv-metric-row"><span>Train MSE</span><strong style="color:#2563EB">${trainErr.toFixed(4)}</strong></div>
    <div class="bv-metric-row"><span>Test MSE</span><strong style="color:#DC2626">${testErr.toFixed(4)}</strong></div>
    <div class="bv-metric-row" style="margin-top:.4rem;padding-top:.4rem;border-top:1px solid var(--border)">
      <span>Overfitting gap</span><strong>${(testErr - trainErr).toFixed(4)}</strong>
    </div>
    <div style="margin-top:.65rem;padding:.45rem .7rem;border-radius:7px;background:${zoneColor[zone]}18;border:1px solid ${zoneColor[zone]}40;font-size:.82rem;font-weight:700;color:${zoneColor[zone]};">
      ${zoneLabel[zone]}
    </div>`;

  ['underfit', 'balanced', 'overfit'].forEach(z => {
    document.getElementById('bv-card-' + z).classList.toggle('active', zone === z);
  });
  document.getElementById('bv-degree-label').textContent = degree;
}

function initBiasVariance() {
  initBVData();
  initBVScatter();
  initBVErrorChart();
  updateBV(3);
  document.getElementById('bv-degree').addEventListener('input', e => updateBV(+e.target.value));
}

/* ── 3. DATA SPLITTING ──────────────────────────────────────────────── */

let splitCircles;

function initSplitViz() {
  const el = document.getElementById('split-viz');
  const W = el.offsetWidth || 480;
  const COLS = 25, ROWS = 6, n = 150;
  const cell = Math.floor((W - 16) / COLS);
  const H = ROWS * cell + 12;

  const svg = d3.select('#split-viz').append('svg').attr('width', W).attr('height', H);
  const g = svg.append('g').attr('transform', 'translate(8,6)');

  const shuffled = seededShuffle(d3.range(n), mulberry32(999));
  const pos = new Array(n);
  shuffled.forEach((orig, rank) => {
    pos[orig] = { col: rank % COLS, row: Math.floor(rank / COLS) };
  });

  const r = cell * 0.36;
  splitCircles = g.selectAll('circle').data(d3.range(n)).enter().append('circle')
    .attr('cx', i => pos[i].col * cell + cell / 2)
    .attr('cy', i => pos[i].row * cell + cell / 2)
    .attr('r', r);

  updateSplit(70);

  document.getElementById('split-pct').addEventListener('input', e => {
    const pct = +e.target.value;
    document.getElementById('split-pct-label').textContent = pct + '%';
    updateSplit(pct);
  });
}

function updateSplit(pct) {
  const nTrain = Math.round(150 * pct / 100);
  splitCircles.attr('fill', (_, i) => i < nTrain ? '#2563EB' : '#F97316').attr('fill-opacity', 0.78);
  document.getElementById('split-train-count').textContent = nTrain;
  document.getElementById('split-test-count').textContent = 150 - nTrain;
}

/* ── 4. CROSS-VALIDATION ────────────────────────────────────────────── */

let cvK = 5, cvFold = 0, cvAccs = {};
const CV_FOLD_COLS = d3.schemeTableau10;

function computeCVAccs(k) {
  const n = 150, fs = Math.floor(n / k);
  return Array.from({ length: k }, (_, f) => {
    const s = f * fs, e = f === k - 1 ? n : s + fs;
    return knnAccuracy([...d3.range(0, s), ...d3.range(e, n)], d3.range(s, e));
  });
}

function drawCVViz() {
  const el = document.getElementById('cv-viz');
  el.innerHTML = '';
  const W = el.offsetWidth || 480;
  const COLS = 30, n = 150;
  const cell = Math.floor((W - 16) / COLS);
  const rows = Math.ceil(n / COLS);
  const H = rows * cell + 4;
  const k = cvK, fs = Math.floor(n / k);

  const svg = d3.select('#cv-viz').append('svg').attr('width', W).attr('height', H);
  const g = svg.append('g').attr('transform', 'translate(8,2)');

  g.selectAll('rect').data(d3.range(n)).enter().append('rect')
    .attr('x', i => (i % COLS) * cell + 1).attr('y', i => Math.floor(i / COLS) * cell + 1)
    .attr('width', cell - 2).attr('height', cell - 2).attr('rx', 2)
    .attr('fill', i => {
      const fold = Math.min(Math.floor(i / fs), k - 1);
      return fold === cvFold ? CV_FOLD_COLS[fold % 10] : '#E2E8F0';
    })
    .attr('fill-opacity', i => Math.min(Math.floor(i / fs), k - 1) === cvFold ? 1 : 0.45);
}

function updateCVInfo() {
  const k = cvK, accs = cvAccs[k], fs = Math.floor(150 / k);
  const nVal = cvFold === k - 1 ? 150 - cvFold * fs : fs;
  document.getElementById('cv-current-fold').textContent = `${cvFold + 1} / ${k}`;
  document.getElementById('cv-val-count').textContent = nVal;
  document.getElementById('cv-train-count').textContent = 150 - nVal;

  const mean = accs.reduce((s, a) => s + a, 0) / k;
  const std  = Math.sqrt(accs.reduce((s, a) => s + (a - mean) ** 2, 0) / k);
  document.getElementById('cv-mean-acc').textContent = `${(mean * 100).toFixed(1)}% ± ${(std * 100).toFixed(1)}%`;

  document.getElementById('cv-fold-stats').innerHTML = accs.map((acc, f) => {
    const active = f === cvFold;
    const c = CV_FOLD_COLS[f % 10];
    return `<span class="cv-fold-badge" style="background:${active ? c : '#F1F5F9'};color:${active ? 'white' : '#475569'};border:1.5px solid ${active ? c : '#E2E8F0'}">
      F${f + 1}: ${(acc * 100).toFixed(1)}%</span>`;
  }).join('');
}

function initCVViz() {
  cvAccs[3]  = computeCVAccs(3);
  cvAccs[5]  = computeCVAccs(5);
  cvAccs[10] = computeCVAccs(10);
  drawCVViz();
  updateCVInfo();
}

window.setCVK = k => {
  cvK = k; cvFold = 0;
  [3, 5, 10].forEach(v => document.getElementById('cv-k' + v).classList.toggle('active', v === k));
  drawCVViz(); updateCVInfo();
};

window.cvStep = () => { cvFold = (cvFold + 1) % cvK; drawCVViz(); updateCVInfo(); };

/* ── 5. MODEL EVALUATION METRICS OVERVIEW ───────────────────────────── */
// Static content only — no separate JS needed; handled inline in HTML

/* ── 6. LEARNING CURVES ─────────────────────────────────────────────── */

function computeLearningCurves() {
  const rng = mulberry32(777);
  const all = seededShuffle(d3.range(150), rng);
  const sizes = [10, 15, 20, 25, 30, 40, 50, 60, 75, 90, 110, 120];
  return sizes.map(s => {
    const tr = all.slice(0, s);
    const va = all.slice(120, 150); // fixed 30-sample val set
    if (s < 5) return null;
    return {
      size: s,
      trainErr: 1 - knnAccuracy(tr, tr),
      valErr:   1 - knnAccuracy(tr, va)
    };
  }).filter(Boolean);
}

function initLearningCurves() {
  const data = computeLearningCurves();
  const el = document.getElementById('learning-curves-chart');
  const W = el.offsetWidth || 480, H = 220;
  const m = { top: 12, right: 16, bottom: 38, left: 50 };
  const w = W - m.left - m.right, h = H - m.top - m.bottom;

  const svg = d3.select('#learning-curves-chart').append('svg').attr('width', W).attr('height', H);
  const g = svg.append('g').attr('transform', `translate(${m.left},${m.top})`);

  const xS = d3.scaleLinear().domain([8, 125]).range([0, w]);
  const yMax = Math.max(d3.max(data, d => d.valErr), 0.12);
  const yS = d3.scaleLinear().domain([0, yMax * 1.18]).range([h, 0]);

  g.append('g').attr('transform', `translate(0,${h})`).call(d3.axisBottom(xS).ticks(7))
    .call(ax => ax.select('.domain').attr('stroke', '#E2E8F0'));
  g.append('g').call(d3.axisLeft(yS).ticks(5).tickFormat(d => (d * 100).toFixed(0) + '%'))
    .call(ax => ax.select('.domain').attr('stroke', '#E2E8F0'));

  g.selectAll('.ygrid').data(yS.ticks(5)).enter().append('line')
    .attr('x1', 0).attr('x2', w).attr('y1', d => yS(d)).attr('y2', d => yS(d))
    .attr('stroke', '#E2E8F0').attr('stroke-width', 1);

  g.append('text').attr('x', w / 2).attr('y', h + 30).attr('text-anchor', 'middle')
    .attr('fill', '#64748B').attr('font-size', 11).text('Training Set Size');
  g.append('text').attr('transform', 'rotate(-90)').attr('x', -h / 2).attr('y', -40)
    .attr('text-anchor', 'middle').attr('fill', '#64748B').attr('font-size', 11).text('Error Rate');

  // Shaded gap
  g.append('path').datum(data)
    .attr('d', d3.area().x(d => xS(d.size)).y0(d => yS(d.trainErr)).y1(d => yS(d.valErr)).curve(d3.curveCatmullRom))
    .attr('fill', '#FEE2E2').attr('fill-opacity', 0.4);

  const mkLine = key => d3.line().x(d => xS(d.size)).y(d => yS(d[key])).curve(d3.curveCatmullRom);
  g.append('path').datum(data).attr('d', mkLine('trainErr'))
    .attr('fill', 'none').attr('stroke', '#2563EB').attr('stroke-width', 2.5);
  g.append('path').datum(data).attr('d', mkLine('valErr'))
    .attr('fill', 'none').attr('stroke', '#DC2626').attr('stroke-width', 2.5);

  g.selectAll('.lcd').data(data).enter().append('circle').attr('class', 'lcd')
    .attr('cx', d => xS(d.size)).attr('cy', d => yS(d.trainErr)).attr('r', 3).attr('fill', '#2563EB');
  g.selectAll('.lcv').data(data).enter().append('circle').attr('class', 'lcv')
    .attr('cx', d => xS(d.size)).attr('cy', d => yS(d.valErr)).attr('r', 3).attr('fill', '#DC2626');

  const last = data[data.length - 1];
  g.append('text').attr('x', xS(last.size) + 4).attr('y', yS(last.valErr) - 6)
    .attr('fill', '#DC2626').attr('font-size', 10).text('Val');
  g.append('text').attr('x', xS(last.size) + 4).attr('y', yS(last.trainErr) + 12)
    .attr('fill', '#2563EB').attr('font-size', 10).text('Train');

  // Overfitting annotation
  const midX = xS(25);
  g.append('text').attr('x', midX).attr('y', yS((data[2].valErr + data[2].trainErr) / 2))
    .attr('fill', '#991B1B').attr('font-size', 9.5).attr('font-style', 'italic').text('← overfitting gap');
}

/* ── 7. REGULARISATION DEMO ─────────────────────────────────────────── */

let regCurvePath;

function initRegScatter() {
  const el = document.getElementById('reg-scatter');
  const W = el.offsetWidth || 340, H = 175;
  const m = { top: 8, right: 8, bottom: 30, left: 38 };
  const w = W - m.left - m.right, h = H - m.top - m.bottom;

  const svg = d3.select('#reg-scatter').append('svg').attr('width', W).attr('height', H);
  const g = svg.append('g').attr('transform', `translate(${m.left},${m.top})`);
  svg._xS = d3.scaleLinear().domain([-0.04, 1.04]).range([0, w]);
  svg._yS = d3.scaleLinear().domain([-2.1, 2.1]).range([h, 0]);
  window._regSvg = svg;

  const { _xS: xS, _yS: yS } = svg;
  g.append('g').attr('transform', `translate(0,${h})`).call(d3.axisBottom(xS).ticks(5).tickSize(-h))
    .call(ax => { ax.select('.domain').remove(); ax.selectAll('.tick line').attr('stroke', '#E2E8F0'); });
  g.append('g').call(d3.axisLeft(yS).ticks(4).tickSize(-w))
    .call(ax => { ax.select('.domain').remove(); ax.selectAll('.tick line').attr('stroke', '#E2E8F0'); });

  g.append('path').datum(d3.range(0, 1.005, 0.005))
    .attr('d', d3.line().x(x => xS(x)).y(x => yS(Math.sin(2 * Math.PI * x))))
    .attr('fill', 'none').attr('stroke', '#CBD5E1').attr('stroke-width', 1.5).attr('stroke-dasharray', '5,3');

  g.selectAll('.rg-pt').data(bvTrainX).enter().append('circle').attr('class', 'rg-pt')
    .attr('cx', (_, i) => xS(bvTrainX[i])).attr('cy', (_, i) => yS(bvTrainY[i]))
    .attr('r', 4).attr('fill', '#2563EB').attr('fill-opacity', 0.7);

  regCurvePath = g.append('path').attr('fill', 'none').attr('stroke', '#EF4444').attr('stroke-width', 2.5);
  updateReg(0);

  document.getElementById('reg-lambda').addEventListener('input', e => {
    const v = +e.target.value;
    document.getElementById('reg-lambda-label').textContent = v;
    updateReg(v);
  });
}

function updateReg(raw) {
  const { _xS: xS, _yS: yS } = window._regSvg;
  const lambda = raw === 0 ? 1e-10 : Math.pow(10, (raw / 100) * 4 - 4); // 1e-4 to 1
  const coeffs = polyFit(bvTrainX.map(norm), bvTrainY, 9, lambda);
  const xs = d3.range(0, 1.005, 0.005);
  regCurvePath.attr('d', d3.line()
    .x(x => xS(x)).y(x => yS(Math.max(-2.2, Math.min(2.2, polyEval(coeffs, norm(x))))))(xs));
}

/* ── SECTION NAV DOTS ───────────────────────────────────────────────── */

function initSectionNav() {
  const links = [...document.querySelectorAll('.ml-section-nav a')];
  const observer = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        const id = e.target.id;
        links.forEach(l => l.classList.toggle('active', l.getAttribute('href') === '#' + id));
      }
    });
  }, { threshold: 0.35 });
  ['intro', 'bias-variance', 'data-splitting', 'cross-validation', 'metrics-overview', 'overfitting']
    .forEach(id => { const el = document.getElementById(id); if (el) observer.observe(el); });
}

/* ── INIT ───────────────────────────────────────────────────────────── */

document.addEventListener('DOMContentLoaded', () => {
  initIntroScatter();
  initBiasVariance();
  initSplitViz();
  initCVViz();
  initLearningCurves();
  initRegScatter();
  initSectionNav();
});
