/* statistics.js */

/* ── Math helpers ── */
function mean(arr) { return arr.reduce((a, b) => a + b, 0) / arr.length; }
function median(arr) {
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
function mode(arr) {
  const freq = {};
  arr.forEach(v => { freq[v] = (freq[v] || 0) + 1; });
  const maxF = Math.max(...Object.values(freq));
  const modes = Object.keys(freq).filter(k => freq[k] === maxF).map(Number);
  return modes.length === arr.length ? null : modes; // null if all unique
}
function variance(arr) {
  const m = mean(arr);
  return arr.reduce((s, x) => s + (x - m) ** 2, 0) / arr.length;
}
function stddev(arr) { return Math.sqrt(variance(arr)); }
function quantile(arr, q) {
  const s = [...arr].sort((a, b) => a - b);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}
function zscores(arr) {
  const m = mean(arr), sd = stddev(arr);
  return arr.map(x => sd ? (x - m) / sd : 0);
}

/* ── Section 1: Central Tendency ── */
(function initCentral() {
  let values = [2, 3, 3, 4, 5, 5, 6, 7, 8];

  const W = 480, H = 220;
  const M = { t: 60, r: 20, b: 40, l: 20 };
  const XMIN = 0, XMAX = 30;
  const iW = W - M.l - M.r;

  const svg = document.getElementById('central-svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

  const px = v => M.l + (v - XMIN) / (XMAX - XMIN) * iW;

  // Axis line
  const axis = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  axis.setAttribute('x1', M.l); axis.setAttribute('x2', M.l + iW);
  axis.setAttribute('y1', H - M.b); axis.setAttribute('y2', H - M.b);
  axis.setAttribute('stroke', '#CBD5E1'); axis.setAttribute('stroke-width', '2');
  svg.appendChild(axis);

  // Tick marks
  for (let v = 0; v <= 30; v += 5) {
    const tick = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    tick.setAttribute('x1', px(v)); tick.setAttribute('x2', px(v));
    tick.setAttribute('y1', H - M.b); tick.setAttribute('y2', H - M.b + 6);
    tick.setAttribute('stroke', '#CBD5E1'); tick.setAttribute('stroke-width', '1.5');
    svg.appendChild(tick);
    const lbl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    lbl.setAttribute('x', px(v)); lbl.setAttribute('y', H - M.b + 18);
    lbl.setAttribute('text-anchor', 'middle'); lbl.setAttribute('font-size', '10');
    lbl.setAttribute('fill', '#94A3B8'); lbl.textContent = v;
    svg.appendChild(lbl);
  }

  // Hit area for adding points
  const hitArea = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  hitArea.setAttribute('x', M.l); hitArea.setAttribute('y', M.t);
  hitArea.setAttribute('width', iW); hitArea.setAttribute('height', H - M.t - M.b);
  hitArea.setAttribute('fill', 'transparent'); hitArea.style.cursor = 'crosshair';
  svg.appendChild(hitArea);

  // Dynamic elements layer
  const dynLayer = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  svg.appendChild(dynLayer);

  function render() {
    while (dynLayer.firstChild) dynLayer.removeChild(dynLayer.firstChild);

    if (!values.length) {
      document.getElementById('stat-mean').textContent = '—';
      document.getElementById('stat-median').textContent = '—';
      document.getElementById('stat-mode').textContent = '—';
      document.getElementById('central-insight').textContent = 'Add some values to get started.';
      return;
    }

    const mn = mean(values);
    const med = median(values);
    const modeVals = mode(values);

    document.getElementById('stat-mean').textContent = mn.toFixed(2);
    document.getElementById('stat-median').textContent = med.toFixed(2);
    document.getElementById('stat-mode').textContent = modeVals ? modeVals.join(', ') : 'No mode';

    // Insight
    const diff = Math.abs(mn - med);
    let insight;
    if (diff < 0.5) {
      insight = 'Mean ≈ Median — data looks roughly symmetric. Either measure works well.';
    } else if (mn > med) {
      insight = `Mean (${mn.toFixed(1)}) > Median (${med.toFixed(1)}) — data is right-skewed. High values are pulling the mean up.`;
    } else {
      insight = `Mean (${mn.toFixed(1)}) < Median (${med.toFixed(1)}) — data is left-skewed. Low values are pulling the mean down.`;
    }
    document.getElementById('central-insight').innerHTML = insight;

    // Group dots by value for stacking
    const groups = {};
    values.forEach((v, i) => { if (!groups[v]) groups[v] = []; groups[v].push(i); });

    Object.entries(groups).forEach(([v, idxs]) => {
      idxs.forEach((origIdx, stack) => {
        const cx = px(+v);
        const cy = H - M.b - 14 - stack * 16;
        const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        c.setAttribute('cx', cx); c.setAttribute('cy', cy);
        c.setAttribute('r', '6'); c.setAttribute('fill', '#6366F1');
        c.setAttribute('opacity', '0.8');
        c.setAttribute('stroke', 'white'); c.setAttribute('stroke-width', '1.5');
        c.style.cursor = 'pointer';
        c.addEventListener('dblclick', () => {
          values.splice(origIdx, 1);
          render();
        });
        dynLayer.appendChild(c);
      });
    });

    // Mean line
    function addVline(xv, color, labelText, yOffset) {
      const x = px(xv);
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', x); line.setAttribute('x2', x);
      line.setAttribute('y1', M.t - 15); line.setAttribute('y2', H - M.b);
      line.setAttribute('stroke', color); line.setAttribute('stroke-width', '2');
      line.setAttribute('stroke-dasharray', '5,3');
      dynLayer.appendChild(line);
      const lbl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      lbl.setAttribute('x', x + 3); lbl.setAttribute('y', M.t - 16 + yOffset * 12);
      lbl.setAttribute('font-size', '9'); lbl.setAttribute('font-weight', '700');
      lbl.setAttribute('fill', color); lbl.textContent = labelText;
      dynLayer.appendChild(lbl);
    }

    addVline(mn, '#2563EB', `Mean ${mn.toFixed(1)}`, 0);
    addVline(med, '#059669', `Median ${med.toFixed(1)}`, 1);
    if (modeVals) {
      modeVals.forEach(mv => addVline(mv, '#7C3AED', `Mode ${mv}`, 2));
    }
  }

  hitArea.addEventListener('click', e => {
    const svgRect = svg.getBoundingClientRect();
    const rawX = (e.clientX - svgRect.left) / svgRect.width * W;
    const v = Math.round((rawX - M.l) / iW * (XMAX - XMIN) + XMIN);
    if (v >= XMIN && v <= XMAX) { values.push(v); render(); }
  });

  document.getElementById('central-reset').addEventListener('click', () => {
    values = [2, 3, 3, 4, 5, 5, 6, 7, 8]; render();
  });
  document.getElementById('central-add-outlier').addEventListener('click', () => {
    values.push(25); render();
  });
  document.getElementById('central-symmetric').addEventListener('click', () => {
    values = [4, 5, 5, 6, 6, 6, 7, 7, 8]; render();
  });
  document.getElementById('central-skewed').addEventListener('click', () => {
    values = [1, 1, 2, 2, 2, 3, 3, 4, 18, 22]; render();
  });

  render();
})();

/* ── Section 2: Spread ── */
(function initSpread() {
  const W = 480, H = 260, M = { t: 20, r: 20, b: 40, l: 50 };
  const iW = W - M.l - M.r, iH = H - M.t - M.b;
  const MEAN = 10, XMIN = -6, XMAX = 26;
  const N = 40;

  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function boxMuller(rng) { return Math.sqrt(-2 * Math.log(rng() + 1e-14)) * Math.cos(2 * Math.PI * rng()); }

  const rng = mulberry32(99);
  const baseValues = Array.from({ length: N }, () => boxMuller(rng));

  const svg = document.getElementById('spread-svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

  const px = x => M.l + (x - XMIN) / (XMAX - XMIN) * iW;
  const py = y => M.t + iH - y * iH;

  // Axis
  const axLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  axLine.setAttribute('x1', M.l); axLine.setAttribute('x2', M.l + iW);
  axLine.setAttribute('y1', M.t + iH); axLine.setAttribute('y2', M.t + iH);
  axLine.setAttribute('stroke', '#CBD5E1'); axLine.setAttribute('stroke-width', '1.5');
  svg.appendChild(axLine);

  const dynG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  svg.appendChild(dynG);

  const dotG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  svg.appendChild(dotG);

  function normalPdf(x, m, s) { return Math.exp(-0.5 * ((x - m) / s) ** 2) / (s * Math.sqrt(2 * Math.PI)); }

  function renderSpread(sd) {
    while (dynG.firstChild) dynG.removeChild(dynG.firstChild);
    while (dotG.firstChild) dotG.removeChild(dotG.firstChild);

    const values = baseValues.map(v => MEAN + v * sd);
    const actualMean = mean(values);
    const actualVar = variance(values);
    const actualSd = stddev(values);

    document.getElementById('stat-variance').textContent = actualVar.toFixed(2);
    document.getElementById('stat-stddev').textContent = actualSd.toFixed(2);

    const peakY = normalPdf(actualMean, actualMean, actualSd);
    const scaleY = 0.85;

    // ±1σ band
    const band1 = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    band1.setAttribute('x', px(actualMean - actualSd));
    band1.setAttribute('width', px(actualMean + actualSd) - px(actualMean - actualSd));
    band1.setAttribute('y', M.t); band1.setAttribute('height', iH);
    band1.setAttribute('fill', '#EEF2FF'); band1.setAttribute('opacity', '0.8');
    dynG.appendChild(band1);

    // Bell curve path
    const steps = 120;
    let d = '';
    for (let i = 0; i <= steps; i++) {
      const x = XMIN + (i / steps) * (XMAX - XMIN);
      const y = normalPdf(x, actualMean, actualSd) / peakY * scaleY;
      d += (i === 0 ? 'M' : 'L') + px(x).toFixed(1) + ',' + py(y).toFixed(1);
    }
    const curve = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    curve.setAttribute('d', d); curve.setAttribute('fill', 'none');
    curve.setAttribute('stroke', '#4F46E5'); curve.setAttribute('stroke-width', '2.5');
    dynG.appendChild(curve);

    // Mean line
    const meanLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    meanLine.setAttribute('x1', px(actualMean)); meanLine.setAttribute('x2', px(actualMean));
    meanLine.setAttribute('y1', M.t); meanLine.setAttribute('y2', M.t + iH);
    meanLine.setAttribute('stroke', '#2563EB'); meanLine.setAttribute('stroke-width', '2');
    meanLine.setAttribute('stroke-dasharray', '5,3'); dynG.appendChild(meanLine);

    // ±1σ lines
    [-1, 1].forEach(dir => {
      const x = actualMean + dir * actualSd;
      const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      l.setAttribute('x1', px(x)); l.setAttribute('x2', px(x));
      l.setAttribute('y1', M.t); l.setAttribute('y2', M.t + iH);
      l.setAttribute('stroke', '#6366F1'); l.setAttribute('stroke-width', '1.5');
      l.setAttribute('stroke-dasharray', '4,3'); dynG.appendChild(l);
      const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      t.setAttribute('x', px(x) + (dir * 4)); t.setAttribute('y', M.t + 14);
      t.setAttribute('text-anchor', dir > 0 ? 'start' : 'end');
      t.setAttribute('font-size', '9'); t.setAttribute('fill', '#6366F1');
      t.textContent = `${dir > 0 ? '+' : '–'}1σ`; dynG.appendChild(t);
    });

    // Axis ticks for mean
    [actualMean - actualSd, actualMean, actualMean + actualSd].forEach(v => {
      const lbl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      lbl.setAttribute('x', px(v)); lbl.setAttribute('y', M.t + iH + 14);
      lbl.setAttribute('text-anchor', 'middle'); lbl.setAttribute('font-size', '9');
      lbl.setAttribute('fill', '#94A3B8'); lbl.textContent = v.toFixed(1);
      dynG.appendChild(lbl);
    });

    // Scatter dots at baseline
    values.forEach(v => {
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      c.setAttribute('cx', px(Math.max(XMIN, Math.min(XMAX, v))));
      c.setAttribute('cy', M.t + iH - 6);
      c.setAttribute('r', '3'); c.setAttribute('fill', '#6366F1'); c.setAttribute('opacity', '0.4');
      dotG.appendChild(c);
    });
  }

  const slider = document.getElementById('spread-slider');
  slider.addEventListener('input', () => {
    const v = +slider.value;
    document.getElementById('spread-val').textContent = v.toFixed(1);
    renderSpread(v);
  });
  renderSpread(3);

  // Sigma rule chart
  (function drawSigmaRule() {
    const svg = document.getElementById('sigma-svg');
    const W2 = 500, H2 = 200;
    svg.setAttribute('viewBox', `0 0 ${W2} ${H2}`);
    const M2 = { t: 20, r: 20, b: 50, l: 20 };
    const iW2 = W2 - M2.l - M2.r;
    const MU = W2 / 2, SD_PX = iW2 / 8;

    const bandDefs = [
      { sigmas: 3, color: '#FEF3C7', pct: '99.7%' },
      { sigmas: 2, color: '#FDE68A', pct: '95%' },
      { sigmas: 1, color: '#F59E0B', pct: '68%' },
    ];

    bandDefs.forEach(({ sigmas, color, pct }) => {
      const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      r.setAttribute('x', MU - sigmas * SD_PX); r.setAttribute('y', M2.t);
      r.setAttribute('width', 2 * sigmas * SD_PX); r.setAttribute('height', H2 - M2.t - M2.b);
      r.setAttribute('fill', color); svg.appendChild(r);
      const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      t.setAttribute('x', MU); t.setAttribute('y', M2.t + 14 * (4 - sigmas));
      t.setAttribute('text-anchor', 'middle'); t.setAttribute('font-size', '11');
      t.setAttribute('font-weight', '700'); t.setAttribute('fill', '#92400E');
      t.textContent = pct; svg.appendChild(t);
    });

    // Curve
    const peakY = normalPdf(0, 0, 1);
    let d2 = '';
    for (let i = 0; i <= 120; i++) {
      const z = -4 + (i / 120) * 8;
      const y = M2.t + (H2 - M2.t - M2.b) * (1 - normalPdf(z, 0, 1) / peakY * 0.9);
      d2 += (i === 0 ? 'M' : 'L') + (MU + z * SD_PX).toFixed(1) + ',' + y.toFixed(1);
    }
    const curve = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    curve.setAttribute('d', d2); curve.setAttribute('fill', 'none');
    curve.setAttribute('stroke', '#92400E'); curve.setAttribute('stroke-width', '2.5');
    svg.appendChild(curve);

    // Sigma labels
    [-3, -2, -1, 0, 1, 2, 3].forEach(s => {
      const x = MU + s * SD_PX;
      const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      l.setAttribute('x1', x); l.setAttribute('x2', x);
      l.setAttribute('y1', H2 - M2.b); l.setAttribute('y2', H2 - M2.b + 6);
      l.setAttribute('stroke', '#78350F'); l.setAttribute('stroke-width', '1'); svg.appendChild(l);
      const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      t.setAttribute('x', x); t.setAttribute('y', H2 - M2.b + 18);
      t.setAttribute('text-anchor', 'middle'); t.setAttribute('font-size', '10');
      t.setAttribute('fill', '#78350F');
      t.textContent = s === 0 ? 'μ' : `${s > 0 ? '+' : ''}${s}σ`; svg.appendChild(t);
    });

    function normalPdf(x, m, s) { return Math.exp(-0.5 * ((x - m) / s) ** 2); }
  })();

  // Iris spread chart
  (function drawIrisSpread() {
    const feats = ['petal_length', 'sepal_length', 'sepal_width', 'petal_width'];
    const labels = ['Petal Length', 'Sepal Length', 'Sepal Width', 'Petal Width'];
    const colors = ['#4F46E5', '#059669', '#DB2777', '#B45309'];
    const svg = document.getElementById('iris-spread-svg');
    const W3 = 500, H3 = 180, M3 = { t: 20, r: 20, b: 30, l: 100 };
    svg.setAttribute('viewBox', `0 0 ${W3} ${H3}`);
    const iW3 = W3 - M3.l - M3.r, iH3 = H3 - M3.t - M3.b;
    const rowH = iH3 / feats.length;

    const statsEl = document.getElementById('iris-spread-stats');
    statsEl.innerHTML = '';

    feats.forEach((feat, fi) => {
      const vals = IRIS_DATA.map(d => d[feat]);
      const mn = mean(vals), sd = stddev(vals);
      const minV = Math.min(...vals), maxV = Math.max(...vals);
      const y = M3.t + fi * rowH + rowH / 2;
      const px3 = v => M3.l + (v - minV) / (maxV - minV) * iW3;

      // Label
      const lbl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      lbl.setAttribute('x', M3.l - 6); lbl.setAttribute('y', y + 4);
      lbl.setAttribute('text-anchor', 'end'); lbl.setAttribute('font-size', '10');
      lbl.setAttribute('fill', '#475569'); lbl.textContent = labels[fi]; svg.appendChild(lbl);

      // Baseline
      const bl = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      bl.setAttribute('x1', M3.l); bl.setAttribute('x2', M3.l + iW3);
      bl.setAttribute('y1', y); bl.setAttribute('y2', y);
      bl.setAttribute('stroke', '#E2E8F0'); svg.appendChild(bl);

      // ±1σ band
      const band = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      band.setAttribute('x', px3(mn - sd)); band.setAttribute('y', y - 8);
      band.setAttribute('width', px3(mn + sd) - px3(mn - sd));
      band.setAttribute('height', 16); band.setAttribute('rx', '3');
      band.setAttribute('fill', colors[fi]); band.setAttribute('opacity', '0.2'); svg.appendChild(band);

      // Data points
      vals.forEach(v => {
        const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        c.setAttribute('cx', px3(v)); c.setAttribute('cy', y);
        c.setAttribute('r', '2.5'); c.setAttribute('fill', colors[fi]); c.setAttribute('opacity', '0.45');
        svg.appendChild(c);
      });

      // Mean marker
      const meanMk = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      meanMk.setAttribute('x1', px3(mn)); meanMk.setAttribute('x2', px3(mn));
      meanMk.setAttribute('y1', y - 10); meanMk.setAttribute('y2', y + 10);
      meanMk.setAttribute('stroke', colors[fi]); meanMk.setAttribute('stroke-width', '2.5'); svg.appendChild(meanMk);

      statsEl.innerHTML += `<span style="font-size:.82rem;"><strong style="color:${colors[fi]};">${labels[fi]}:</strong> mean=${mn.toFixed(2)}, σ=${sd.toFixed(2)}</span>`;
    });
  })();
})();

/* ── Section 3: Outliers ── */
(function initOutliers() {
  // Use Iris petal_length as base + inject some outliers
  const base = IRIS_DATA.map(d => d.petal_length);
  const withOutliers = [...base, 0.1, 0.3, 8.5, 9.2];

  let mode = 'iqr';
  const W = 500, H = 300, M = { t: 20, r: 20, b: 40, l: 60 };
  const iW = W - M.l - M.r, iH = H - M.t - M.b;

  const minV = Math.min(...withOutliers), maxV = Math.max(...withOutliers);
  const pad = 0.2;
  const px = v => M.l + (v - minV + pad) / (maxV - minV + 2 * pad) * iW;

  const svg = document.getElementById('outlier-svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

  // Axis
  const ax = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  ax.setAttribute('x1', M.l); ax.setAttribute('x2', M.l + iW);
  ax.setAttribute('y1', M.t + iH); ax.setAttribute('y2', M.t + iH);
  ax.setAttribute('stroke', '#CBD5E1'); ax.setAttribute('stroke-width', '1.5'); svg.appendChild(ax);

  // Axis ticks
  [1, 2, 3, 4, 5, 6, 7, 8, 9].forEach(v => {
    const x = px(v);
    const tick = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    tick.setAttribute('x1', x); tick.setAttribute('x2', x);
    tick.setAttribute('y1', M.t + iH); tick.setAttribute('y2', M.t + iH + 5);
    tick.setAttribute('stroke', '#CBD5E1'); svg.appendChild(tick);
    const lbl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    lbl.setAttribute('x', x); lbl.setAttribute('y', M.t + iH + 16);
    lbl.setAttribute('text-anchor', 'middle'); lbl.setAttribute('font-size', '9');
    lbl.setAttribute('fill', '#94A3B8'); lbl.textContent = v; svg.appendChild(lbl);
  });

  const axLbl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  axLbl.setAttribute('x', M.l + iW / 2); axLbl.setAttribute('y', H - 4);
  axLbl.setAttribute('text-anchor', 'middle'); axLbl.setAttribute('font-size', '10');
  axLbl.setAttribute('fill', '#64748B'); axLbl.textContent = 'Petal Length (cm)'; svg.appendChild(axLbl);

  const dynG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  svg.appendChild(dynG);

  function getIQROutliers(mult) {
    const Q1 = quantile(withOutliers, 0.25);
    const Q3 = quantile(withOutliers, 0.75);
    const IQR = Q3 - Q1;
    const lower = Q1 - mult * IQR;
    const upper = Q3 + mult * IQR;
    return { Q1, Q3, IQR, lower, upper, outliers: withOutliers.map(v => v < lower || v > upper) };
  }

  function getZOutliers(thresh) {
    const zs = zscores(withOutliers);
    return { zs, outliers: zs.map(z => Math.abs(z) > thresh) };
  }

  function render() {
    while (dynG.firstChild) dynG.removeChild(dynG.firstChild);

    let outlierMask, fenceInfo;

    if (mode === 'iqr') {
      const mult = +document.getElementById('iqr-mult').value;
      const res = getIQROutliers(mult);
      outlierMask = res.outliers;

      // Box plot
      const boxY = M.t + iH * 0.3;
      const boxH2 = iH * 0.25;

      // Whiskers
      const inliers = withOutliers.filter((_, i) => !outlierMask[i]);
      const wMin = Math.max(res.lower, Math.min(...inliers));
      const wMax = Math.min(res.upper, Math.max(...inliers));

      [wMin, wMax].forEach(v => {
        const wl = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        wl.setAttribute('x1', px(v)); wl.setAttribute('x2', px(v));
        wl.setAttribute('y1', boxY); wl.setAttribute('y2', boxY + boxH2);
        wl.setAttribute('stroke', '#4F46E5'); wl.setAttribute('stroke-width', '2'); dynG.appendChild(wl);
      });
      const whiskerLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      whiskerLine.setAttribute('x1', px(wMin)); whiskerLine.setAttribute('x2', px(wMax));
      whiskerLine.setAttribute('y1', boxY + boxH2 / 2); whiskerLine.setAttribute('y2', boxY + boxH2 / 2);
      whiskerLine.setAttribute('stroke', '#94A3B8'); whiskerLine.setAttribute('stroke-width', '1.5');
      whiskerLine.setAttribute('stroke-dasharray', '4,3'); dynG.appendChild(whiskerLine);

      // IQR box
      const box = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      box.setAttribute('x', px(res.Q1)); box.setAttribute('y', boxY);
      box.setAttribute('width', px(res.Q3) - px(res.Q1));
      box.setAttribute('height', boxH2); box.setAttribute('rx', '3');
      box.setAttribute('fill', '#EEF2FF'); box.setAttribute('stroke', '#4F46E5');
      box.setAttribute('stroke-width', '2'); dynG.appendChild(box);

      // Median line
      const med = median(withOutliers);
      const medLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      medLine.setAttribute('x1', px(med)); medLine.setAttribute('x2', px(med));
      medLine.setAttribute('y1', boxY); medLine.setAttribute('y2', boxY + boxH2);
      medLine.setAttribute('stroke', '#3730A3'); medLine.setAttribute('stroke-width', '2.5'); dynG.appendChild(medLine);

      // Fence lines
      [res.lower, res.upper].forEach(f => {
        const fl = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        fl.setAttribute('x1', px(f)); fl.setAttribute('x2', px(f));
        fl.setAttribute('y1', M.t); fl.setAttribute('y2', M.t + iH);
        fl.setAttribute('stroke', '#EF4444'); fl.setAttribute('stroke-width', '1.5');
        fl.setAttribute('stroke-dasharray', '6,3'); dynG.appendChild(fl);
        const ft = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        ft.setAttribute('x', px(f) + 3); ft.setAttribute('y', M.t + 12);
        ft.setAttribute('font-size', '8'); ft.setAttribute('fill', '#EF4444');
        ft.textContent = f.toFixed(2); dynG.appendChild(ft);
      });

      fenceInfo = `Q1=${res.Q1.toFixed(2)}, Q3=${res.Q3.toFixed(2)}, IQR=${res.IQR.toFixed(2)} · Fences: [${res.lower.toFixed(2)}, ${res.upper.toFixed(2)}]`;
      document.getElementById('outlier-explain').innerHTML =
        `<strong>IQR method:</strong> Points outside [Q1 − ${mult}×IQR, Q3 + ${mult}×IQR] are flagged. The shaded box covers the middle 50% of data.`;
      document.getElementById('outlier-hint').textContent =
        `Box = middle 50% (Q1→Q3). Red dashed lines = fences. Red × = outliers.`;
    } else {
      const thresh = +document.getElementById('zscore-thresh').value;
      const res = getZOutliers(thresh);
      outlierMask = res.outliers;
      const mn = mean(withOutliers), sd = stddev(withOutliers);
      // ±threshold sigma lines
      [-thresh, thresh].forEach(z => {
        const v = mn + z * sd;
        const fl = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        fl.setAttribute('x1', px(v)); fl.setAttribute('x2', px(v));
        fl.setAttribute('y1', M.t); fl.setAttribute('y2', M.t + iH);
        fl.setAttribute('stroke', '#EF4444'); fl.setAttribute('stroke-width', '1.5');
        fl.setAttribute('stroke-dasharray', '6,3'); dynG.appendChild(fl);
        const ft = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        ft.setAttribute('x', px(v) + 3); ft.setAttribute('y', M.t + 12);
        ft.setAttribute('font-size', '8'); ft.setAttribute('fill', '#EF4444');
        ft.textContent = `z=${z > 0 ? '+' : ''}${z.toFixed(1)}`; dynG.appendChild(ft);
      });
      // Mean line
      const ml = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      ml.setAttribute('x1', px(mn)); ml.setAttribute('x2', px(mn));
      ml.setAttribute('y1', M.t); ml.setAttribute('y2', M.t + iH);
      ml.setAttribute('stroke', '#2563EB'); ml.setAttribute('stroke-width', '1.5');
      ml.setAttribute('stroke-dasharray', '4,3'); dynG.appendChild(ml);
      document.getElementById('outlier-explain').innerHTML =
        `<strong>Z-score method:</strong> Each point's distance from the mean is measured in standard deviations. Points with |z| > ${thresh.toFixed(1)} are outliers.`;
      document.getElementById('outlier-hint').textContent =
        `Blue dashed = mean. Red dashed = ±${thresh.toFixed(1)}σ threshold. Red × = outliers.`;
    }

    // Draw all points (stacked by proximity)
    const sorted = [...withOutliers].map((v, i) => ({ v, i, isOut: outlierMask[i] })).sort((a, b) => a.v - b.v);
    const stacks = {};
    sorted.forEach(({ v, i, isOut }) => {
      const xBin = Math.round(v * 4) / 4;
      stacks[xBin] = (stacks[xBin] || 0);
      const cy = M.t + iH - 14 - stacks[xBin] * 13;
      stacks[xBin]++;

      if (isOut) {
        const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        t.setAttribute('x', px(v)); t.setAttribute('y', cy + 5);
        t.setAttribute('text-anchor', 'middle'); t.setAttribute('font-size', '14');
        t.setAttribute('font-weight', '900'); t.setAttribute('fill', '#EF4444');
        t.textContent = '×'; dynG.appendChild(t);
      } else {
        const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        c.setAttribute('cx', px(v)); c.setAttribute('cy', cy);
        c.setAttribute('r', '4.5'); c.setAttribute('fill', '#4F46E5');
        c.setAttribute('opacity', '0.65'); c.setAttribute('stroke', 'white');
        c.setAttribute('stroke-width', '1'); dynG.appendChild(c);
      }
    });

    const nOut = outlierMask.filter(Boolean).length;
    document.getElementById('outlier-stats').innerHTML =
      `<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:.5rem;text-align:center;">
        <div><div style="font-size:.72rem;font-weight:700;color:var(--muted);text-transform:uppercase;">Total points</div><div style="font-size:1.5rem;font-weight:900;">${withOutliers.length}</div></div>
        <div><div style="font-size:.72rem;font-weight:700;color:#EF4444;text-transform:uppercase;">Outliers</div><div style="font-size:1.5rem;font-weight:900;color:#EF4444;">${nOut}</div></div>
        <div><div style="font-size:.72rem;font-weight:700;color:var(--muted);text-transform:uppercase;">Clean</div><div style="font-size:1.5rem;font-weight:900;color:#059669;">${withOutliers.length - nOut}</div></div>
      </div>`;
  }

  document.getElementById('out-btn-iqr').addEventListener('click', () => {
    mode = 'iqr';
    document.getElementById('out-btn-iqr').classList.add('active');
    document.getElementById('out-btn-zscore').classList.remove('active');
    document.getElementById('iqr-controls').style.display = '';
    document.getElementById('zscore-controls').style.display = 'none';
    render();
  });
  document.getElementById('out-btn-zscore').addEventListener('click', () => {
    mode = 'zscore';
    document.getElementById('out-btn-zscore').classList.add('active');
    document.getElementById('out-btn-iqr').classList.remove('active');
    document.getElementById('zscore-controls').style.display = '';
    document.getElementById('iqr-controls').style.display = 'none';
    render();
  });
  document.getElementById('iqr-mult').addEventListener('input', () => {
    document.getElementById('iqr-mult-val').textContent = (+document.getElementById('iqr-mult').value).toFixed(2);
    render();
  });
  document.getElementById('zscore-thresh').addEventListener('input', () => {
    document.getElementById('zscore-thresh-val').textContent = (+document.getElementById('zscore-thresh').value).toFixed(1);
    render();
  });

  render();
})();

/* ── Section 4: Iris summary table ── */
(function fillIrisTable() {
  const feats = [
    { key: 'sepal_length', label: 'Sepal Length (cm)' },
    { key: 'sepal_width',  label: 'Sepal Width (cm)' },
    { key: 'petal_length', label: 'Petal Length (cm)' },
    { key: 'petal_width',  label: 'Petal Width (cm)' },
  ];

  const tbody = document.getElementById('iris-stats-body');
  feats.forEach(({ key, label }) => {
    const vals = IRIS_DATA.map(d => d[key]);
    const mn = mean(vals), med = median(vals), sd = stddev(vals), v = variance(vals);
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="feat-name">${label}</td>
      <td>${Math.min(...vals).toFixed(1)}</td>
      <td>${Math.max(...vals).toFixed(1)}</td>
      <td>${mn.toFixed(2)}</td>
      <td>${med.toFixed(2)}</td>
      <td>${sd.toFixed(3)}</td>
      <td>${v.toFixed(3)}</td>`;
    tbody.appendChild(tr);
  });
})();
