/* ============================================================
   data-visualisation.js — pure SVG, no external library
   ============================================================ */

const SPECIES       = ['setosa', 'versicolor', 'virginica'];
const SPECIES_COLORS = { setosa: '#3B82F6', versicolor: '#F97316', virginica: '#10B981' };
const FEATURE_LABELS = {
  sepal_length: 'Sepal Length (cm)',
  sepal_width:  'Sepal Width (cm)',
  petal_length: 'Petal Length (cm)',
  petal_width:  'Petal Width (cm)',
};

function ns(tag) { return document.createElementNS('http://www.w3.org/2000/svg', tag); }

function svgText(parent, x, y, txt, opts = {}) {
  const t = ns('text');
  t.setAttribute('x', x); t.setAttribute('y', y);
  t.setAttribute('text-anchor', opts.anchor || 'middle');
  t.setAttribute('font-size', opts.size || '.7rem');
  t.setAttribute('fill', opts.fill || '#64748B');
  t.setAttribute('font-family', 'system-ui, sans-serif');
  if (opts.weight) t.setAttribute('font-weight', opts.weight);
  if (opts.style)  t.setAttribute('font-style', opts.style);
  t.textContent = txt;
  parent.appendChild(t);
  return t;
}

function drawAxes(svg, W, H, M, xLabel, yLabel, xDomain, yDomain, xTicks, yTicks) {
  const iW = W - M.l - M.r, iH = H - M.t - M.b;
  const px = v => M.l + (v - xDomain[0]) / (xDomain[1] - xDomain[0]) * iW;
  const py = v => M.t + (1 - (v - yDomain[0]) / (yDomain[1] - yDomain[0])) * iH;

  const bg = ns('rect');
  bg.setAttribute('x', M.l); bg.setAttribute('y', M.t);
  bg.setAttribute('width', iW); bg.setAttribute('height', iH);
  bg.setAttribute('fill', '#F8FAFC'); bg.setAttribute('rx', '4');
  svg.appendChild(bg);

  (yTicks || []).forEach(v => {
    const l = ns('line');
    l.setAttribute('x1', M.l); l.setAttribute('x2', M.l + iW);
    l.setAttribute('y1', py(v)); l.setAttribute('y2', py(v));
    l.setAttribute('stroke', '#E2E8F0'); l.setAttribute('stroke-width', '1');
    svg.appendChild(l);
    svgText(svg, M.l - 5, py(v) + 4, v.toFixed(1), { anchor: 'end', size: '.65rem' });
  });

  (xTicks || []).forEach(v => {
    const l = ns('line');
    l.setAttribute('x1', px(v)); l.setAttribute('x2', px(v));
    l.setAttribute('y1', M.t); l.setAttribute('y2', M.t + iH);
    l.setAttribute('stroke', '#E2E8F0'); l.setAttribute('stroke-width', '1');
    svg.appendChild(l);
    svgText(svg, px(v), M.t + iH + 14, v.toFixed(1), { anchor: 'middle', size: '.65rem' });
  });

  if (xLabel) svgText(svg, M.l + iW / 2, H - 4, xLabel, { anchor: 'middle', size: '.72rem', fill: '#475569' });
  if (yLabel) {
    const t = svgText(svg, 12, M.t + iH / 2, yLabel, { anchor: 'middle', size: '.72rem', fill: '#475569' });
    t.setAttribute('transform', `rotate(-90, 12, ${M.t + iH / 2})`);
  }

  return { px, py, iW, iH };
}

function quantile(arr, q) {
  const s = [...arr].sort((a, b) => a - b);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

function corr(a, b) {
  const n = a.length;
  const ma = a.reduce((s, v) => s + v, 0) / n;
  const mb = b.reduce((s, v) => s + v, 0) / n;
  const num = a.reduce((s, v, i) => s + (v - ma) * (b[i] - mb), 0);
  const da  = Math.sqrt(a.reduce((s, v) => s + (v - ma) ** 2, 0));
  const db  = Math.sqrt(b.reduce((s, v) => s + (v - mb) ** 2, 0));
  return num / (da * db);
}

function irisValues(feature) {
  return window.IRIS_DATA.map(d => d[feature]);
}

function irisValsBySpecies(feature) {
  const out = {};
  SPECIES.forEach(sp => { out[sp] = []; });
  window.IRIS_DATA.forEach(d => out[d.species].push(d[feature]));
  return out;
}

// ── SCATTER PLOT ─────────────────────────────────────────────

(function initScatter() {
  const svgEl = document.getElementById('scatter-svg');
  const xSel  = document.getElementById('scatter-x');
  const ySel  = document.getElementById('scatter-y');
  const hint  = document.getElementById('scatter-hint');
  const stats = document.getElementById('scatter-stats');
  const legEl = document.getElementById('scatter-legend');
  if (!svgEl) return;

  function draw() {
    svgEl.innerHTML = '';
    const xFeat = xSel.value, yFeat = ySel.value;
    const W = svgEl.clientWidth || 480, H = 320;
    svgEl.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const M = { t: 16, r: 16, b: 42, l: 52 };

    const xs = irisValues(xFeat), ys = irisValues(yFeat);
    const xMin = Math.min(...xs), xMax = Math.max(...xs);
    const yMin = Math.min(...ys), yMax = Math.max(...ys);
    const xPad = (xMax - xMin) * 0.08, yPad = (yMax - yMin) * 0.12;

    function niceTicks(lo, hi, n) {
      const step = Math.pow(10, Math.floor(Math.log10((hi - lo) / n)));
      const ticks = [];
      let v = Math.ceil(lo / step) * step;
      while (v <= hi + 1e-9) { ticks.push(+v.toFixed(4)); v += step; }
      return ticks;
    }

    const xDom = [xMin - xPad, xMax + xPad];
    const yDom = [yMin - yPad, yMax + yPad];
    const { px, py } = drawAxes(svgEl, W, H, M,
      FEATURE_LABELS[xFeat], FEATURE_LABELS[yFeat],
      xDom, yDom,
      niceTicks(xMin, xMax, 5),
      niceTicks(yMin, yMax, 5));

    SPECIES.forEach(sp => {
      const pts = window.IRIS_DATA.filter(d => d.species === sp);
      pts.forEach(d => {
        const c = ns('circle');
        c.setAttribute('cx', px(d[xFeat]));
        c.setAttribute('cy', py(d[yFeat]));
        c.setAttribute('r', '4');
        c.setAttribute('fill', SPECIES_COLORS[sp]);
        c.setAttribute('stroke', 'white');
        c.setAttribute('stroke-width', '1');
        c.setAttribute('opacity', '.8');
        svgEl.appendChild(c);
      });
    });

    const r = corr(xs, ys);
    stats.innerHTML =
      `Pearson correlation: <strong>${r.toFixed(3)}</strong><br>` +
      `<span style="color:var(--muted)">${Math.abs(r) > 0.8 ? 'Strong' : Math.abs(r) > 0.5 ? 'Moderate' : 'Weak'} ${r > 0 ? 'positive' : 'negative'} linear relationship.</span>`;

    hint.textContent = xFeat === yFeat
      ? 'X and Y are the same feature — try picking two different ones.'
      : Math.abs(r) > 0.8
        ? 'Strong correlation — the species group well on this pair. This is what makes classification possible.'
        : 'Weaker correlation — this pair doesn\'t separate species cleanly.';

    legEl.innerHTML = '';
    SPECIES.forEach(sp => {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;gap:.4rem;font-size:.8rem;margin-bottom:.25rem;';
      row.innerHTML = `<span style="width:10px;height:10px;border-radius:50%;background:${SPECIES_COLORS[sp]};flex-shrink:0;"></span>${sp}`;
      legEl.appendChild(row);
    });
  }

  xSel.addEventListener('change', draw);
  ySel.addEventListener('change', draw);
  if (window.IRIS_DATA) draw();
  else window.addEventListener('irisReady', draw);
})();

// ── HISTOGRAM ────────────────────────────────────────────────

(function initHistogram() {
  const svgEl   = document.getElementById('hist-svg');
  const featSel = document.getElementById('hist-feature');
  const binsSl  = document.getElementById('hist-bins');
  const binsVal = document.getElementById('hist-bins-val');
  const allBtn  = document.getElementById('hist-all');
  const splitBtn= document.getElementById('hist-split');
  const infoEl  = document.getElementById('hist-info');
  if (!svgEl) return;

  let splitMode = false;

  function draw() {
    svgEl.innerHTML = '';
    const feat = featSel.value;
    const bins = +binsSl.value;
    binsVal.textContent = bins;

    const W = svgEl.clientWidth || 480, H = 300;
    svgEl.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const M = { t: 20, r: 20, b: 42, l: 48 };
    const iW = W - M.l - M.r, iH = H - M.t - M.b;

    const all = irisValues(feat);
    const lo = Math.min(...all), hi = Math.max(...all);
    const step = (hi - lo) / bins;

    function makeBins(vals) {
      const counts = new Array(bins).fill(0);
      vals.forEach(v => {
        let i = Math.floor((v - lo) / step);
        if (i >= bins) i = bins - 1;
        counts[i]++;
      });
      return counts;
    }

    const allCounts = makeBins(all);
    const maxCount = splitMode
      ? Math.max(...SPECIES.flatMap(sp => makeBins(irisValsBySpecies(feat)[sp])))
      : Math.max(...allCounts);

    const px = v => M.l + (v - lo) / (hi - lo) * iW;
    const py = v => M.t + (1 - v / (maxCount + 1)) * iH;
    const barW = iW / bins;

    // Background
    const bg = ns('rect');
    bg.setAttribute('x', M.l); bg.setAttribute('y', M.t);
    bg.setAttribute('width', iW); bg.setAttribute('height', iH);
    bg.setAttribute('fill', '#F8FAFC'); bg.setAttribute('rx', '4');
    svgEl.appendChild(bg);

    // Y gridlines
    const yStep = Math.ceil(maxCount / 5);
    for (let v = 0; v <= maxCount + yStep; v += yStep) {
      const l = ns('line');
      l.setAttribute('x1', M.l); l.setAttribute('x2', M.l + iW);
      l.setAttribute('y1', py(v)); l.setAttribute('y2', py(v));
      l.setAttribute('stroke', '#E2E8F0'); l.setAttribute('stroke-width', '1');
      svgEl.appendChild(l);
      svgText(svgEl, M.l - 5, py(v) + 4, v, { anchor: 'end', size: '.65rem' });
    }

    if (!splitMode) {
      allCounts.forEach((count, i) => {
        const x = M.l + i * barW;
        const rect = ns('rect');
        rect.setAttribute('x', x + 1); rect.setAttribute('y', py(count));
        rect.setAttribute('width', barW - 2); rect.setAttribute('height', M.t + iH - py(count));
        rect.setAttribute('fill', '#4F46E5'); rect.setAttribute('opacity', '.75');
        rect.setAttribute('rx', '2');
        svgEl.appendChild(rect);
      });
    } else {
      const bySpecies = irisValsBySpecies(feat);
      SPECIES.forEach(sp => {
        const counts = makeBins(bySpecies[sp]);
        counts.forEach((count, i) => {
          if (count === 0) return;
          const x = M.l + i * barW;
          const rect = ns('rect');
          rect.setAttribute('x', x + 1); rect.setAttribute('y', py(count));
          rect.setAttribute('width', barW - 2); rect.setAttribute('height', M.t + iH - py(count));
          rect.setAttribute('fill', SPECIES_COLORS[sp]); rect.setAttribute('opacity', '.55');
          rect.setAttribute('rx', '2');
          svgEl.appendChild(rect);
        });
      });

      // Legend
      SPECIES.forEach((sp, i) => {
        const lx = M.l + 10 + i * 90;
        const r = ns('rect');
        r.setAttribute('x', lx); r.setAttribute('y', M.t + 4);
        r.setAttribute('width', 12); r.setAttribute('height', 10);
        r.setAttribute('fill', SPECIES_COLORS[sp]); r.setAttribute('rx', '2');
        svgEl.appendChild(r);
        svgText(svgEl, lx + 16, M.t + 13, sp, { anchor: 'start', size: '.68rem' });
      });
    }

    // X axis ticks
    const nXTicks = 6;
    for (let i = 0; i <= nXTicks; i++) {
      const v = lo + i / nXTicks * (hi - lo);
      svgText(svgEl, px(v), M.t + iH + 14, v.toFixed(1), { anchor: 'middle', size: '.65rem' });
    }
    svgText(svgEl, M.l + iW / 2, H - 4, FEATURE_LABELS[feat], { size: '.72rem', fill: '#475569' });
    svgText(svgEl, 12, M.t + iH / 2, 'Count', { size: '.72rem', fill: '#475569',
      transform: `rotate(-90, 12, ${M.t + iH / 2})` });
    const yLbl = svgEl.querySelector('text:last-of-type');
    if (yLbl) yLbl.setAttribute('transform', `rotate(-90, 12, ${M.t + iH / 2})`);

    const stddev = vals => {
      const m = vals.reduce((a, b) => a + b, 0) / vals.length;
      return Math.sqrt(vals.reduce((s, v) => s + (v - m) ** 2, 0) / vals.length);
    };
    const m = all.reduce((a, b) => a + b, 0) / all.length;
    const sd = stddev(all);
    const skew = Math.abs(m - quantile(all, 0.5)) < 0.1 * sd ? 'roughly symmetric' : m > quantile(all, 0.5) ? 'right-skewed' : 'left-skewed';
    infoEl.innerHTML = `Mean: <strong>${m.toFixed(2)}</strong> · Std dev: <strong>${sd.toFixed(2)}</strong><br>Distribution appears <strong>${skew}</strong>.`;
  }

  featSel.addEventListener('change', draw);
  binsSl.addEventListener('input', draw);
  allBtn.addEventListener('click', () => { splitMode = false; allBtn.classList.add('active'); splitBtn.classList.remove('active'); draw(); });
  splitBtn.addEventListener('click', () => { splitMode = true; splitBtn.classList.add('active'); allBtn.classList.remove('active'); draw(); });

  if (window.IRIS_DATA) draw();
  else window.addEventListener('irisReady', draw);
})();

// ── BAR CHART ────────────────────────────────────────────────

(function initBarChart() {
  const svgEl   = document.getElementById('bar-svg');
  const featSel = document.getElementById('bar-feature');
  const statsEl = document.getElementById('bar-stats');
  if (!svgEl) return;

  function draw() {
    svgEl.innerHTML = '';
    const feat = featSel.value;
    const W = svgEl.clientWidth || 480, H = 300;
    svgEl.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const M = { t: 24, r: 20, b: 42, l: 52 };
    const iW = W - M.l - M.r, iH = H - M.t - M.b;

    const bySpecies = irisValsBySpecies(feat);
    const stats = SPECIES.map(sp => {
      const vals = bySpecies[sp];
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      const std  = Math.sqrt(vals.reduce((s, v) => s + (v - mean) ** 2, 0) / vals.length);
      return { sp, mean, std };
    });

    const maxVal = Math.max(...stats.map(s => s.mean + s.std)) * 1.12;
    const py = v => M.t + (1 - v / maxVal) * iH;
    const barW = iW / 5;
    const barGap = iW / 4;

    const bg = ns('rect');
    bg.setAttribute('x', M.l); bg.setAttribute('y', M.t);
    bg.setAttribute('width', iW); bg.setAttribute('height', iH);
    bg.setAttribute('fill', '#F8FAFC'); bg.setAttribute('rx', '4');
    svgEl.appendChild(bg);

    // Y gridlines
    const yStep = 0.5;
    for (let v = 0; v <= maxVal; v += yStep) {
      const l = ns('line');
      l.setAttribute('x1', M.l); l.setAttribute('x2', M.l + iW);
      l.setAttribute('y1', py(v)); l.setAttribute('y2', py(v));
      l.setAttribute('stroke', '#E2E8F0'); l.setAttribute('stroke-width', '1');
      svgEl.appendChild(l);
      if (v % 1 === 0) svgText(svgEl, M.l - 5, py(v) + 4, v.toFixed(0), { anchor: 'end', size: '.65rem' });
    }

    stats.forEach(({ sp, mean, std }, i) => {
      const cx = M.l + (i + 0.5) * barGap;
      const rect = ns('rect');
      rect.setAttribute('x', cx - barW / 2); rect.setAttribute('y', py(mean));
      rect.setAttribute('width', barW); rect.setAttribute('height', M.t + iH - py(mean));
      rect.setAttribute('fill', SPECIES_COLORS[sp]); rect.setAttribute('rx', '4');
      rect.setAttribute('opacity', '.8');
      svgEl.appendChild(rect);

      // Error bar
      const errTop = py(mean + std), errBot = py(mean - std);
      const errLine = ns('line');
      errLine.setAttribute('x1', cx); errLine.setAttribute('x2', cx);
      errLine.setAttribute('y1', errTop); errLine.setAttribute('y2', errBot);
      errLine.setAttribute('stroke', '#0F172A'); errLine.setAttribute('stroke-width', '2');
      svgEl.appendChild(errLine);
      [errTop, errBot].forEach(ey => {
        const cap = ns('line');
        cap.setAttribute('x1', cx - 6); cap.setAttribute('x2', cx + 6);
        cap.setAttribute('y1', ey); cap.setAttribute('y2', ey);
        cap.setAttribute('stroke', '#0F172A'); cap.setAttribute('stroke-width', '2');
        svgEl.appendChild(cap);
      });

      // Value label
      svgText(svgEl, cx, py(mean) - 6, mean.toFixed(2), { size: '.68rem', weight: '700', fill: '#0F172A' });

      // X label
      svgText(svgEl, cx, M.t + iH + 16, sp, { size: '.72rem', fill: '#475569' });
    });

    svgText(svgEl, M.l + iW / 2, H - 4, 'Species', { size: '.72rem', fill: '#475569' });

    const yLblEl = svgText(svgEl, 12, M.t + iH / 2, FEATURE_LABELS[feat], { size: '.65rem', fill: '#475569' });
    yLblEl.setAttribute('transform', `rotate(-90, 12, ${M.t + iH / 2})`);

    statsEl.innerHTML = stats.map(s =>
      `<span style="color:${SPECIES_COLORS[s.sp]};font-weight:700;">${s.sp}</span>: mean ${s.mean.toFixed(2)}, std ${s.std.toFixed(2)}<br>`
    ).join('');
  }

  featSel.addEventListener('change', draw);
  if (window.IRIS_DATA) draw();
  else window.addEventListener('irisReady', draw);
})();

// ── BOX PLOT ─────────────────────────────────────────────────

(function initBoxPlot() {
  const svgEl   = document.getElementById('box-svg');
  const featSel = document.getElementById('box-feature');
  const legEl   = document.getElementById('box-legend');
  if (!svgEl) return;

  function draw() {
    svgEl.innerHTML = '';
    const feat = featSel.value;
    const W = svgEl.clientWidth || 480, H = 320;
    svgEl.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const M = { t: 20, r: 20, b: 42, l: 52 };
    const iW = W - M.l - M.r, iH = H - M.t - M.b;

    const bySpecies = irisValsBySpecies(feat);
    const allVals   = irisValues(feat);
    const yMin = Math.min(...allVals) - 0.3;
    const yMax = Math.max(...allVals) + 0.3;
    const py = v => M.t + (1 - (v - yMin) / (yMax - yMin)) * iH;

    const bg = ns('rect');
    bg.setAttribute('x', M.l); bg.setAttribute('y', M.t);
    bg.setAttribute('width', iW); bg.setAttribute('height', iH);
    bg.setAttribute('fill', '#F8FAFC'); bg.setAttribute('rx', '4');
    svgEl.appendChild(bg);

    for (let v = Math.ceil(yMin); v <= yMax; v += 0.5) {
      const l = ns('line');
      l.setAttribute('x1', M.l); l.setAttribute('x2', M.l + iW);
      l.setAttribute('y1', py(v)); l.setAttribute('y2', py(v));
      l.setAttribute('stroke', '#E2E8F0'); l.setAttribute('stroke-width', '1');
      svgEl.appendChild(l);
      if (v % 1 === 0) svgText(svgEl, M.l - 5, py(v) + 4, v.toFixed(0), { anchor: 'end', size: '.65rem' });
    }

    const gap = iW / 4;
    const bW  = gap * 0.45;

    SPECIES.forEach((sp, i) => {
      const vals = [...bySpecies[sp]].sort((a, b) => a - b);
      const q1   = quantile(vals, 0.25);
      const q3   = quantile(vals, 0.75);
      const med  = quantile(vals, 0.5);
      const iqr  = q3 - q1;
      const wLo  = Math.max(vals[0], q1 - 1.5 * iqr);
      const wHi  = Math.min(vals[vals.length - 1], q3 + 1.5 * iqr);
      const cx   = M.l + (i + 0.5) * gap;
      const col  = SPECIES_COLORS[sp];

      // Whisker line
      const whisker = ns('line');
      whisker.setAttribute('x1', cx); whisker.setAttribute('x2', cx);
      whisker.setAttribute('y1', py(wHi)); whisker.setAttribute('y2', py(wLo));
      whisker.setAttribute('stroke', '#475569'); whisker.setAttribute('stroke-width', '1.5');
      svgEl.appendChild(whisker);
      [wLo, wHi].forEach(wv => {
        const cap = ns('line');
        cap.setAttribute('x1', cx - bW / 3); cap.setAttribute('x2', cx + bW / 3);
        cap.setAttribute('y1', py(wv)); cap.setAttribute('y2', py(wv));
        cap.setAttribute('stroke', '#475569'); cap.setAttribute('stroke-width', '1.5');
        svgEl.appendChild(cap);
      });

      // IQR box
      const box = ns('rect');
      box.setAttribute('x', cx - bW / 2); box.setAttribute('y', py(q3));
      box.setAttribute('width', bW); box.setAttribute('height', py(q1) - py(q3));
      box.setAttribute('fill', col); box.setAttribute('opacity', '.2');
      box.setAttribute('stroke', col); box.setAttribute('stroke-width', '2');
      box.setAttribute('rx', '3');
      svgEl.appendChild(box);

      // Median line
      const medLine = ns('line');
      medLine.setAttribute('x1', cx - bW / 2); medLine.setAttribute('x2', cx + bW / 2);
      medLine.setAttribute('y1', py(med)); medLine.setAttribute('y2', py(med));
      medLine.setAttribute('stroke', col); medLine.setAttribute('stroke-width', '2.5');
      svgEl.appendChild(medLine);

      // Outliers
      vals.filter(v => v < wLo || v > wHi).forEach(v => {
        const dot = ns('circle');
        dot.setAttribute('cx', cx); dot.setAttribute('cy', py(v));
        dot.setAttribute('r', '4'); dot.setAttribute('fill', '#DB2777');
        dot.setAttribute('stroke', 'white'); dot.setAttribute('stroke-width', '1');
        svgEl.appendChild(dot);
      });

      svgText(svgEl, cx, M.t + iH + 16, sp, { size: '.72rem', fill: '#475569' });
    });

    svgText(svgEl, M.l + iW / 2, H - 4, 'Species', { size: '.72rem', fill: '#475569' });
    const yLblEl = svgText(svgEl, 12, M.t + iH / 2, FEATURE_LABELS[feat], { size: '.65rem', fill: '#475569' });
    yLblEl.setAttribute('transform', `rotate(-90, 12, ${M.t + iH / 2})`);

    legEl.innerHTML = SPECIES.map(sp =>
      `<div style="display:flex;align-items:center;gap:.4rem;font-size:.8rem;margin-bottom:.2rem;">
        <span style="width:10px;height:10px;border-radius:2px;background:${SPECIES_COLORS[sp]};"></span>${sp}
      </div>`
    ).join('');
  }

  featSel.addEventListener('change', draw);
  if (window.IRIS_DATA) draw();
  else window.addEventListener('irisReady', draw);
})();

// ── CORRELATION HEATMAP ──────────────────────────────────────

(function initHeatmap() {
  const svgEl  = document.getElementById('heatmap-svg');
  const tipBox = document.getElementById('heatmap-tooltip-box');
  if (!svgEl) return;

  function draw() {
    svgEl.innerHTML = '';
    const FEATS = ['sepal_length', 'sepal_width', 'petal_length', 'petal_width'];
    const SHORT = ['Sepal L.', 'Sepal W.', 'Petal L.', 'Petal W.'];
    const n = FEATS.length;
    const W = svgEl.clientWidth || 480, H = 320;
    svgEl.setAttribute('viewBox', `0 0 ${W} ${H}`);

    const M = { t: 50, r: 20, b: 20, l: 70 };
    const iW = W - M.l - M.r, iH = H - M.t - M.b;
    const cellW = iW / n, cellH = iH / n;

    function cellColor(r) {
      const t = (r + 1) / 2; // 0..1
      if (t > 0.5) {
        const s = (t - 0.5) * 2;
        return `rgb(${Math.round(239 - s*110)},${Math.round(68 + s*50)},${Math.round(68 + s*50)})`;
      } else {
        const s = (0.5 - t) * 2;
        return `rgb(${Math.round(59 + s*50)},${Math.round(130 - s*60)},${Math.round(246 - s*80)})`;
      }
    }

    const matrix = FEATS.map(f1 => FEATS.map(f2 => corr(irisValues(f1), irisValues(f2))));

    // Column labels
    SHORT.forEach((lbl, j) => svgText(svgEl, M.l + (j + 0.5) * cellW, M.t - 6, lbl, { size: '.72rem', fill: '#475569' }));
    // Row labels
    SHORT.forEach((lbl, i) => svgText(svgEl, M.l - 6, M.t + (i + 0.5) * cellH + 4, lbl, { anchor: 'end', size: '.72rem', fill: '#475569' }));

    FEATS.forEach((f1, i) => {
      FEATS.forEach((f2, j) => {
        const r = matrix[i][j];
        const x = M.l + j * cellW, y = M.t + i * cellH;
        const cell = ns('rect');
        cell.setAttribute('x', x + 1); cell.setAttribute('y', y + 1);
        cell.setAttribute('width', cellW - 2); cell.setAttribute('height', cellH - 2);
        cell.setAttribute('fill', cellColor(r)); cell.setAttribute('rx', '4');
        cell.setAttribute('cursor', 'pointer');
        cell.setAttribute('opacity', i === j ? '1' : '0.9');
        svgEl.appendChild(cell);

        const lbl = svgText(svgEl, x + cellW / 2, y + cellH / 2 + 5, r.toFixed(2), {
          size: '.72rem', weight: '700',
          fill: Math.abs(r) > 0.4 ? 'white' : '#0F172A'
        });

        const desc = r === 1
          ? 'Perfect positive correlation (same feature)'
          : r >= 0.9 ? 'Very strong positive correlation'
          : r >= 0.7 ? 'Strong positive correlation'
          : r >= 0.3 ? 'Moderate positive correlation'
          : r >= -0.3 ? 'Weak / no linear correlation'
          : r >= -0.7 ? 'Moderate negative correlation'
          : 'Strong negative correlation';

        [cell, lbl].forEach(el => {
          el.addEventListener('mouseenter', () => {
            cell.setAttribute('stroke', '#0F172A'); cell.setAttribute('stroke-width', '2');
            tipBox.innerHTML = `
              <div style="font-weight:700;margin-bottom:.2rem;">${SHORT[i]} × ${SHORT[j]}</div>
              <div style="font-size:1.2rem;font-weight:900;color:${r > 0 ? '#DC2626' : '#2563EB'};">${r.toFixed(3)}</div>
              <div style="color:var(--muted);font-size:.8rem;margin-top:.2rem;">${desc}</div>`;
          });
          el.addEventListener('mouseleave', () => {
            cell.removeAttribute('stroke');
            tipBox.innerHTML = '<div style="color:var(--muted);">Hover a cell to inspect the correlation.</div>';
          });
        });
      });
    });

    // Colour scale legend
    const lW = Math.min(200, iW * 0.7);
    const lX = M.l + (iW - lW) / 2;
    const lY = H - 10;
    const grad = ns('defs');
    const gradEl = ns('linearGradient');
    gradEl.setAttribute('id', 'hm-grad');
    [-1, -0.5, 0, 0.5, 1].forEach((v, i, arr) => {
      const stop = ns('stop');
      stop.setAttribute('offset', `${i / (arr.length - 1) * 100}%`);
      stop.setAttribute('stop-color', cellColor(v));
      gradEl.appendChild(stop);
    });
    grad.appendChild(gradEl);
    svgEl.appendChild(grad);
    const lRect = ns('rect');
    lRect.setAttribute('x', lX); lRect.setAttribute('y', lY - 10);
    lRect.setAttribute('width', lW); lRect.setAttribute('height', 8);
    lRect.setAttribute('fill', 'url(#hm-grad)'); lRect.setAttribute('rx', '4');
    svgEl.appendChild(lRect);
    svgText(svgEl, lX, lY + 4, '−1', { size: '.65rem' });
    svgText(svgEl, lX + lW / 2, lY + 4, '0', { size: '.65rem' });
    svgText(svgEl, lX + lW, lY + 4, '+1', { size: '.65rem' });
  }

  if (window.IRIS_DATA) draw();
  else window.addEventListener('irisReady', draw);
})();

// ── LINE CHART ───────────────────────────────────────────────

(function initLineChart() {
  const svgEl   = document.getElementById('line-svg');
  const rawBtn  = document.getElementById('line-raw');
  const smBtn   = document.getElementById('line-smooth');
  const statsEl = document.getElementById('line-stats');
  if (!svgEl) return;

  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec',
                  'Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const temps  = [3.2,4.1,7.8,12.3,16.9,20.4,22.1,21.8,17.5,11.2,6.3,2.9,
                  2.1,3.8,8.2,13.1,17.4,21.0,23.3,22.9,18.2,12.0,6.8,3.4];

  function rolling(arr, k) {
    return arr.map((_, i) => {
      const lo = Math.max(0, i - Math.floor(k / 2));
      const hi = Math.min(arr.length, lo + k);
      const slice = arr.slice(lo, hi);
      return slice.reduce((a, b) => a + b, 0) / slice.length;
    });
  }

  let showSmooth = false;

  function draw() {
    svgEl.innerHTML = '';
    const W = svgEl.clientWidth || 480, H = 280;
    svgEl.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const M = { t: 20, r: 20, b: 42, l: 44 };
    const iW = W - M.l - M.r, iH = H - M.t - M.b;
    const n = temps.length;
    const yMin = 0, yMax = 26;
    const px = i => M.l + i / (n - 1) * iW;
    const py = v => M.t + (1 - (v - yMin) / (yMax - yMin)) * iH;

    const bg = ns('rect');
    bg.setAttribute('x', M.l); bg.setAttribute('y', M.t);
    bg.setAttribute('width', iW); bg.setAttribute('height', iH);
    bg.setAttribute('fill', '#F8FAFC'); bg.setAttribute('rx', '4');
    svgEl.appendChild(bg);

    [0, 5, 10, 15, 20, 25].forEach(v => {
      const l = ns('line');
      l.setAttribute('x1', M.l); l.setAttribute('x2', M.l + iW);
      l.setAttribute('y1', py(v)); l.setAttribute('y2', py(v));
      l.setAttribute('stroke', '#E2E8F0'); l.setAttribute('stroke-width', '1');
      svgEl.appendChild(l);
      svgText(svgEl, M.l - 5, py(v) + 4, v, { anchor: 'end', size: '.65rem' });
    });

    // Year divider
    const divX = px(11.5);
    const div = ns('line');
    div.setAttribute('x1', divX); div.setAttribute('x2', divX);
    div.setAttribute('y1', M.t); div.setAttribute('y2', M.t + iH);
    div.setAttribute('stroke', '#CBD5E1'); div.setAttribute('stroke-width', '1.5'); div.setAttribute('stroke-dasharray', '5,3');
    svgEl.appendChild(div);
    svgText(svgEl, divX, M.t - 6, '2024', { size: '.65rem', fill: '#94A3B8' });
    svgText(svgEl, M.l + iW * 0.15, M.t - 6, '2023', { size: '.65rem', fill: '#94A3B8' });

    const smooth = rolling(temps, 3);

    function plotLine(data, color, dash, width) {
      const pts = data.map((v, i) => `${px(i)},${py(v)}`).join(' ');
      const p = ns('polyline');
      p.setAttribute('points', pts); p.setAttribute('fill', 'none');
      p.setAttribute('stroke', color); p.setAttribute('stroke-width', width || '2');
      if (dash) p.setAttribute('stroke-dasharray', dash);
      p.setAttribute('stroke-linejoin', 'round'); p.setAttribute('stroke-linecap', 'round');
      svgEl.appendChild(p);
    }

    plotLine(temps, '#4F46E5', null, showSmooth ? '1' : '2');
    if (showSmooth) plotLine(smooth, '#DB2777', null, '2.5');

    // X labels (every 3 months)
    for (let i = 0; i < n; i += 3) {
      svgText(svgEl, px(i), M.t + iH + 14, months[i], { size: '.65rem' });
    }

    svgText(svgEl, M.l + iW / 2, H - 4, 'Month', { size: '.72rem', fill: '#475569' });
    const yL = svgText(svgEl, 12, M.t + iH / 2, 'Temp (°C)', { size: '.72rem', fill: '#475569' });
    yL.setAttribute('transform', `rotate(-90, 12, ${M.t + iH / 2})`);

    // Legend
    const legX = M.l + iW - 160;
    const legLine = ns('line');
    legLine.setAttribute('x1', legX); legLine.setAttribute('x2', legX + 20);
    legLine.setAttribute('y1', M.t + 10); legLine.setAttribute('y2', M.t + 10);
    legLine.setAttribute('stroke', '#4F46E5'); legLine.setAttribute('stroke-width', '2');
    svgEl.appendChild(legLine);
    svgText(svgEl, legX + 24, M.t + 14, 'Monthly', { anchor: 'start', size: '.7rem' });
    if (showSmooth) {
      const smLine = ns('line');
      smLine.setAttribute('x1', legX); smLine.setAttribute('x2', legX + 20);
      smLine.setAttribute('y1', M.t + 26); smLine.setAttribute('y2', M.t + 26);
      smLine.setAttribute('stroke', '#DB2777'); smLine.setAttribute('stroke-width', '2.5');
      svgEl.appendChild(smLine);
      svgText(svgEl, legX + 24, M.t + 30, '3-month avg', { anchor: 'start', size: '.7rem' });
    }

    const avg = temps.reduce((a, b) => a + b, 0) / n;
    statsEl.innerHTML = `Average: <strong>${avg.toFixed(1)}°C</strong> · Min: <strong>${Math.min(...temps)}°C</strong> · Max: <strong>${Math.max(...temps)}°C</strong>`;
  }

  rawBtn.addEventListener('click', () => { showSmooth = false; rawBtn.classList.add('active'); smBtn.classList.remove('active'); draw(); });
  smBtn.addEventListener('click',  () => { showSmooth = true;  smBtn.classList.add('active');  rawBtn.classList.remove('active'); draw(); });

  draw();
})();
