/* supervised.js */

/* ── Seeded PRNG ── */
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/* ── Generate synthetic house data ── */
(function generateHouseData() {
  const rng = mulberry32(42);
  const n = 100;
  const sizes = [], beds = [], locs = [], prices = [];
  for (let i = 0; i < n; i++) {
    const s = 600 + rng() * 2400;
    const b = Math.max(1, Math.round(1 + rng() * 5));
    const l = 1 + rng() * 9;
    const noise = (rng() - 0.5) * 40000;
    sizes.push(s); beds.push(b); locs.push(l);
    prices.push(s * 150 + b * 10000 + l * 5000 + noise);
  }
  window.HOUSE_DATA = { sizes, beds, locs, prices };
})();

/* ── Simple linear regression (OLS, closed form) ── */
function linReg1D(xs, ys) {
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
  const slope = den ? num / den : 0;
  const intercept = my - slope * mx;
  return { slope, intercept };
}

function multiLinReg(X, y) {
  // X: array of [feat1, feat2, ...], y: array
  // Normal equation: β = (X'X)^-1 X'y  (with bias column)
  const n = X.length, p = X[0].length + 1;
  const Xb = X.map(row => [1, ...row]);
  const XtX = Array.from({ length: p }, () => new Array(p).fill(0));
  const Xty = new Array(p).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < p; j++) {
      Xty[j] += Xb[i][j] * y[i];
      for (let k = 0; k < p; k++) XtX[j][k] += Xb[i][j] * Xb[i][k];
    }
  }
  // Gaussian elimination
  const M = XtX.map((row, i) => [...row, Xty[i]]);
  for (let col = 0; col < p; col++) {
    let maxR = col;
    for (let r = col + 1; r < p; r++) if (Math.abs(M[r][col]) > Math.abs(M[maxR][col])) maxR = r;
    [M[col], M[maxR]] = [M[maxR], M[col]];
    for (let r = col + 1; r < p; r++) {
      const f = M[r][col] / (M[col][col] || 1e-14);
      for (let k = col; k <= p; k++) M[r][k] -= f * M[col][k];
    }
  }
  const beta = new Array(p).fill(0);
  for (let i = p - 1; i >= 0; i--) {
    beta[i] = M[i][p] / (M[i][i] || 1e-14);
    for (let j = i - 1; j >= 0; j--) M[j][p] -= M[j][i] * beta[i];
  }
  return beta; // [intercept, b1, b2, ...]
}

/* ── Section 1: House price regression ── */
(function initHouseRegression() {
  const { sizes, beds, locs, prices } = HOUSE_DATA;

  // Fit models
  const simple = linReg1D(sizes, prices);
  const multi = multiLinReg(sizes.map((s, i) => [s, beds[i], locs[i]]), prices);

  const W = 480, H = 320, M = { t: 20, r: 20, b: 50, l: 70 };
  const iW = W - M.l - M.r, iH = H - M.t - M.b;

  const minS = Math.min(...sizes), maxS = Math.max(...sizes);
  const minP = Math.min(...prices), maxP = Math.max(...prices);
  const padS = (maxS - minS) * 0.05, padP = (maxP - minP) * 0.05;

  const sx = s => M.l + ((s - minS + padS) / (maxS - minS + 2 * padS)) * iW;
  const sy = p => M.t + iH - ((p - minP + padP) / (maxP - minP + 2 * padP)) * iH;

  const svg = document.getElementById('house-svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

  // Grid lines
  [0, 0.25, 0.5, 0.75, 1].forEach(t => {
    const y = M.t + iH * (1 - t);
    const price = minP + t * (maxP - minP);
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', M.l); line.setAttribute('x2', M.l + iW);
    line.setAttribute('y1', y); line.setAttribute('y2', y);
    line.setAttribute('stroke', '#E2E8F0'); line.setAttribute('stroke-width', '1');
    svg.appendChild(line);
    const lbl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    lbl.setAttribute('x', M.l - 6); lbl.setAttribute('y', y + 4);
    lbl.setAttribute('text-anchor', 'end'); lbl.setAttribute('font-size', '10');
    lbl.setAttribute('fill', '#94A3B8');
    lbl.textContent = '£' + Math.round(price / 1000) + 'k';
    svg.appendChild(lbl);
  });

  // Axis labels
  const axisY = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  axisY.setAttribute('x', 12); axisY.setAttribute('y', M.t + iH / 2);
  axisY.setAttribute('text-anchor', 'middle'); axisY.setAttribute('font-size', '11');
  axisY.setAttribute('fill', '#64748B'); axisY.setAttribute('transform', `rotate(-90, 12, ${M.t + iH / 2})`);
  axisY.textContent = 'Price (£)';
  svg.appendChild(axisY);

  const axisX = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  axisX.setAttribute('x', M.l + iW / 2); axisX.setAttribute('y', H - 6);
  axisX.setAttribute('text-anchor', 'middle'); axisX.setAttribute('font-size', '11');
  axisX.setAttribute('fill', '#64748B');
  axisX.textContent = 'House Size (sq ft)';
  svg.appendChild(axisX);

  // Scatter dots
  sizes.forEach((s, i) => {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('cx', sx(s)); c.setAttribute('cy', sy(prices[i]));
    c.setAttribute('r', '4'); c.setAttribute('fill', '#6366F1'); c.setAttribute('opacity', '0.45');
    svg.appendChild(c);
  });

  // Regression line
  const pts = [[minS, simple.slope * minS + simple.intercept], [maxS, simple.slope * maxS + simple.intercept]];
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  line.setAttribute('x1', sx(pts[0][0])); line.setAttribute('y1', sy(pts[0][1]));
  line.setAttribute('x2', sx(pts[1][0])); line.setAttribute('y2', sy(pts[1][1]));
  line.setAttribute('stroke', '#F97316'); line.setAttribute('stroke-width', '2.5');
  svg.appendChild(line);

  // Prediction dot
  const predDot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  predDot.setAttribute('r', '7'); predDot.setAttribute('fill', '#4F46E5');
  predDot.setAttribute('stroke', 'white'); predDot.setAttribute('stroke-width', '2');
  svg.appendChild(predDot);

  function update() {
    const size = +document.getElementById('house-size').value;
    const b = +document.getElementById('house-beds').value;
    const loc = +document.getElementById('house-loc').value;
    document.getElementById('size-val').textContent = size.toLocaleString();
    document.getElementById('bed-val').textContent = b;
    document.getElementById('loc-val').textContent = loc.toFixed(1);

    const pred = multi[0] + multi[1] * size + multi[2] * b + multi[3] * loc;
    document.getElementById('house-pred').textContent = '£' + Math.round(pred).toLocaleString();
    document.getElementById('house-formula').textContent =
      `${multi[1].toFixed(0)}×size + ${multi[2].toFixed(0)}×beds + ${multi[3].toFixed(0)}×loc + ${multi[0].toFixed(0)}`;

    const clampedPred = Math.max(minP, Math.min(maxP, pred));
    predDot.setAttribute('cx', sx(size));
    predDot.setAttribute('cy', sy(clampedPred));
  }

  ['house-size', 'house-beds', 'house-loc'].forEach(id =>
    document.getElementById(id).addEventListener('input', update)
  );
  update();
})();

/* ── Section 2: Logistic regression / churn ── */
(function initChurn() {
  const sigmoid = z => 1 / (1 + Math.exp(-z));

  // Approximate logistic regression coefficients (based on notebook patterns)
  // z = intercept + coef_age*age_norm + coef_usage*usage_norm + coef_tickets*tickets_norm + coef_contract*contract
  const coefs = { intercept: -0.4, age: 0.8, usage: 0.7, tickets: -0.5, contract: 0.6 };

  const W = 480, H = 300, M = { t: 30, r: 20, b: 50, l: 55 };
  const iW = W - M.l - M.r, iH = H - M.t - M.b;

  const svg = document.getElementById('sigmoid-svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

  // Grid
  [0, 0.25, 0.5, 0.75, 1].forEach(t => {
    const y = M.t + iH * (1 - t);
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    g.setAttribute('x1', M.l); g.setAttribute('x2', M.l + iW);
    g.setAttribute('y1', y); g.setAttribute('y2', y);
    g.setAttribute('stroke', '#E2E8F0'); g.setAttribute('stroke-width', '1');
    svg.appendChild(g);
    const lbl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    lbl.setAttribute('x', M.l - 5); lbl.setAttribute('y', y + 4);
    lbl.setAttribute('text-anchor', 'end'); lbl.setAttribute('font-size', '10');
    lbl.setAttribute('fill', '#94A3B8'); lbl.textContent = (t * 100) + '%';
    svg.appendChild(lbl);
  });

  // Axis label
  const axisY = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  axisY.setAttribute('x', 12); axisY.setAttribute('y', M.t + iH / 2);
  axisY.setAttribute('text-anchor', 'middle'); axisY.setAttribute('font-size', '11');
  axisY.setAttribute('fill', '#64748B'); axisY.setAttribute('transform', `rotate(-90,12,${M.t + iH / 2})`);
  axisY.textContent = 'Churn Probability';
  svg.appendChild(axisY);

  const axisX = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  axisX.setAttribute('x', M.l + iW / 2); axisX.setAttribute('y', H - 8);
  axisX.setAttribute('text-anchor', 'middle'); axisX.setAttribute('font-size', '11');
  axisX.setAttribute('fill', '#64748B'); axisX.textContent = 'Risk Score (z)';
  svg.appendChild(axisX);

  // Draw sigmoid curve
  const zMin = -6, zMax = 6;
  const zx = z => M.l + ((z - zMin) / (zMax - zMin)) * iW;
  const py = p => M.t + iH - p * iH;
  const steps = 100;
  let d = '';
  for (let i = 0; i <= steps; i++) {
    const z = zMin + (i / steps) * (zMax - zMin);
    const p = sigmoid(z);
    d += (i === 0 ? 'M' : 'L') + zx(z).toFixed(1) + ',' + py(p).toFixed(1);
  }
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d); path.setAttribute('fill', 'none');
  path.setAttribute('stroke', '#4F46E5'); path.setAttribute('stroke-width', '2.5');
  svg.appendChild(path);

  // Decision threshold line
  const thresh = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  thresh.setAttribute('x1', M.l); thresh.setAttribute('x2', M.l + iW);
  thresh.setAttribute('y1', py(0.5)); thresh.setAttribute('y2', py(0.5));
  thresh.setAttribute('stroke', '#F59E0B'); thresh.setAttribute('stroke-width', '1.5');
  thresh.setAttribute('stroke-dasharray', '5,4');
  svg.appendChild(thresh);
  const threshLbl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  threshLbl.setAttribute('x', M.l + iW - 4); threshLbl.setAttribute('y', py(0.5) - 5);
  threshLbl.setAttribute('text-anchor', 'end'); threshLbl.setAttribute('font-size', '10');
  threshLbl.setAttribute('fill', '#B45309'); threshLbl.textContent = 'threshold 50%';
  svg.appendChild(threshLbl);

  // Current customer dot
  const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  dot.setAttribute('r', '8'); dot.setAttribute('stroke', 'white'); dot.setAttribute('stroke-width', '2.5');
  svg.appendChild(dot);

  // Vertical line from x-axis to dot
  const vline = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  vline.setAttribute('stroke-dasharray', '4,3'); vline.setAttribute('stroke-width', '1.5');
  svg.insertBefore(vline, dot);

  function computeZ(age, usage, tickets, contract) {
    // Normalise into rough [-1, 1] range, then apply sign so that
    // low age, low usage, high tickets, month-to-month → high churn (positive z)
    const ageN = (age - 30) / 30;         // old = low churn
    const usageN = (usage - 30) / 30;     // high usage = low churn
    const ticketsN = (tickets - 5) / 5;   // many tickets = high churn
    const contractN = (1 - contract) / 1; // month-to-month (0) = high churn
    return coefs.intercept - coefs.age * ageN - coefs.usage * usageN + coefs.tickets * ticketsN + coefs.contract * contractN;
  }

  const contractLabels = ['Month-to-month', '1-year', '2-year'];

  function update() {
    const age = +document.getElementById('churn-age').value;
    const usage = +document.getElementById('churn-usage').value;
    const tickets = +document.getElementById('churn-tickets').value;
    const contract = +document.getElementById('churn-contract').value;

    document.getElementById('age-val').textContent = age;
    document.getElementById('usage-val').textContent = usage;
    document.getElementById('tickets-val').textContent = tickets;
    document.getElementById('contract-val').textContent = contractLabels[contract];

    const z = computeZ(age, usage, tickets, contract);
    const prob = sigmoid(z);
    const pct = Math.round(prob * 100);

    document.getElementById('churn-bar').style.width = pct + '%';
    document.getElementById('churn-pred').textContent = pct + '%';

    const verdict = document.getElementById('churn-verdict');
    if (prob < 0.35) {
      verdict.textContent = 'Low churn risk — customer is likely to stay.';
      verdict.style.color = '#059669';
      dot.setAttribute('fill', '#059669');
      vline.setAttribute('stroke', '#059669');
    } else if (prob < 0.6) {
      verdict.textContent = 'Moderate churn risk — worth monitoring.';
      verdict.style.color = '#B45309';
      dot.setAttribute('fill', '#F59E0B');
      vline.setAttribute('stroke', '#F59E0B');
    } else {
      verdict.textContent = 'High churn risk — consider intervention.';
      verdict.style.color = '#DC2626';
      dot.setAttribute('fill', '#EF4444');
      vline.setAttribute('stroke', '#EF4444');
    }

    const clampedZ = Math.max(zMin, Math.min(zMax, z));
    dot.setAttribute('cx', zx(clampedZ));
    dot.setAttribute('cy', py(prob));
    vline.setAttribute('x1', zx(clampedZ)); vline.setAttribute('x2', zx(clampedZ));
    vline.setAttribute('y1', py(prob)); vline.setAttribute('y2', M.t + iH);
  }

  ['churn-age', 'churn-usage', 'churn-tickets', 'churn-contract'].forEach(id =>
    document.getElementById(id).addEventListener('input', update)
  );
  update();
})();

/* ── Section 3: Decision tree diagram + feature importance ── */
(function initTree() {
  // --- Decision tree ---
  const tSvg = document.getElementById('tree-svg');
  const TW = tSvg.parentElement.clientWidth || 380;
  tSvg.setAttribute('viewBox', `0 0 ${TW} 280`);

  const nodes = [
    { id: 0, label: 'Credit score', threshold: '> 650?', x: 0.5, y: 0.1, root: true },
    { id: 1, label: 'Income', threshold: '> £50k?', x: 0.27, y: 0.35 },
    { id: 2, label: 'Debt ratio', threshold: '< 0.43?', x: 0.73, y: 0.35 },
    { id: 3, label: 'Reject', leaf: true, reject: true, x: 0.12, y: 0.62 },
    { id: 4, label: 'Approve', leaf: true, x: 0.42, y: 0.62 },
    { id: 5, label: 'Reject', leaf: true, reject: true, x: 0.58, y: 0.62 },
    { id: 6, label: 'Approve', leaf: true, x: 0.88, y: 0.62 },
  ];
  const edges = [
    [0, 1, 'No'], [0, 2, 'Yes'],
    [1, 3, 'No'], [1, 4, 'Yes'],
    [2, 5, 'No'], [2, 6, 'Yes'],
  ];

  function tx(xRel) { return xRel * TW; }
  function ty(yRel) { return yRel * 280; }

  // Edges first
  edges.forEach(([from, to, lbl]) => {
    const n1 = nodes[from], n2 = nodes[to];
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', tx(n1.x)); line.setAttribute('y1', ty(n1.y) + 22);
    line.setAttribute('x2', tx(n2.x)); line.setAttribute('y2', ty(n2.y) - 3);
    line.setAttribute('stroke', '#CBD5E1'); line.setAttribute('stroke-width', '1.5');
    tSvg.appendChild(line);
    const mid = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    mid.setAttribute('x', (tx(n1.x) + tx(n2.x)) / 2 + (n2.x < n1.x ? -6 : 6));
    mid.setAttribute('y', (ty(n1.y) + ty(n2.y)) / 2 + 4);
    mid.setAttribute('text-anchor', 'middle'); mid.setAttribute('font-size', '9');
    mid.setAttribute('fill', '#94A3B8'); mid.textContent = lbl;
    tSvg.appendChild(mid);
  });

  // Nodes
  nodes.forEach(n => {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('transform', `translate(${tx(n.x)},${ty(n.y)})`);
    if (n.leaf) {
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      const w = 60, h = 26;
      rect.setAttribute('x', -w / 2); rect.setAttribute('y', -h / 2);
      rect.setAttribute('width', w); rect.setAttribute('height', h);
      rect.setAttribute('rx', '13'); rect.setAttribute('ry', '13');
      rect.setAttribute('fill', n.reject ? '#FEE2E2' : '#D1FAE5');
      rect.setAttribute('stroke', n.reject ? '#FCA5A5' : '#6EE7B7');
      g.appendChild(rect);
      const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      t.setAttribute('text-anchor', 'middle'); t.setAttribute('y', 4);
      t.setAttribute('font-size', '11'); t.setAttribute('font-weight', '700');
      t.setAttribute('fill', n.reject ? '#991B1B' : '#065F46');
      t.textContent = n.label;
      g.appendChild(t);
    } else {
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      const w = n.root ? 110 : 90, h = 44;
      rect.setAttribute('x', -w / 2); rect.setAttribute('y', -h / 2);
      rect.setAttribute('width', w); rect.setAttribute('height', h);
      rect.setAttribute('rx', '8'); rect.setAttribute('ry', '8');
      rect.setAttribute('fill', '#EEF2FF');
      rect.setAttribute('stroke', '#818CF8');
      g.appendChild(rect);
      const t1 = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      t1.setAttribute('text-anchor', 'middle'); t1.setAttribute('y', -6);
      t1.setAttribute('font-size', '11'); t1.setAttribute('font-weight', '700'); t1.setAttribute('fill', '#3730A3');
      t1.textContent = n.label;
      const t2 = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      t2.setAttribute('text-anchor', 'middle'); t2.setAttribute('y', 10);
      t2.setAttribute('font-size', '10'); t2.setAttribute('fill', '#6366F1');
      t2.textContent = n.threshold;
      g.appendChild(t1); g.appendChild(t2);
    }
    tSvg.appendChild(g);
  });

  // --- Feature importance bar chart ---
  const fiSvg = document.getElementById('fi-svg');
  const FW = fiSvg.parentElement.clientWidth || 380;
  fiSvg.setAttribute('viewBox', `0 0 ${FW} 280`);

  const features = [
    { name: 'Credit Score', imp: 0.38, color: '#4F46E5' },
    { name: 'Debt-to-Income', imp: 0.27, color: '#059669' },
    { name: 'Income', imp: 0.19, color: '#B45309' },
    { name: 'Employment Yrs', imp: 0.10, color: '#7C3AED' },
    { name: 'Loan Amount', imp: 0.06, color: '#DB2777' },
  ];

  const FM = { t: 20, r: 20, b: 40, l: 120 };
  const FiW = FW - FM.l - FM.r, FiH = 280 - FM.t - FM.b;
  const barH = Math.min(36, FiH / features.length - 8);

  features.forEach((f, i) => {
    const y = FM.t + i * (FiH / features.length) + (FiH / features.length - barH) / 2;
    // Label
    const lbl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    lbl.setAttribute('x', FM.l - 8); lbl.setAttribute('y', y + barH / 2 + 4);
    lbl.setAttribute('text-anchor', 'end'); lbl.setAttribute('font-size', '11');
    lbl.setAttribute('fill', '#475569');
    lbl.textContent = f.name;
    fiSvg.appendChild(lbl);
    // Bar
    const bar = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bar.setAttribute('x', FM.l); bar.setAttribute('y', y);
    bar.setAttribute('height', barH); bar.setAttribute('width', f.imp * FiW);
    bar.setAttribute('rx', '4'); bar.setAttribute('fill', f.color); bar.setAttribute('opacity', '0.85');
    fiSvg.appendChild(bar);
    // Value
    const val = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    val.setAttribute('x', FM.l + f.imp * FiW + 5); val.setAttribute('y', y + barH / 2 + 4);
    val.setAttribute('font-size', '11'); val.setAttribute('font-weight', '700');
    val.setAttribute('fill', f.color);
    val.textContent = (f.imp * 100).toFixed(0) + '%';
    fiSvg.appendChild(val);
  });

  // X axis
  const xAxisLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  xAxisLine.setAttribute('x1', FM.l); xAxisLine.setAttribute('x2', FM.l + FiW);
  xAxisLine.setAttribute('y1', FM.t + FiH); xAxisLine.setAttribute('y2', FM.t + FiH);
  xAxisLine.setAttribute('stroke', '#E2E8F0'); xAxisLine.setAttribute('stroke-width', '1');
  fiSvg.appendChild(xAxisLine);
})();
