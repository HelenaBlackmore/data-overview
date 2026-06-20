/* unsupervised.js */

/* ── Colours ── */
const CLUSTER_COLORS = ['#4F46E5','#059669','#DB2777','#B45309','#0891B2','#7C3AED','#DC2626','#65A30D'];
const SPECIES_COLORS = { setosa: '#3B82F6', versicolor: '#F97316', virginica: '#10B981' };

/* ── Seeded PRNG (for centroid init) ── */
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/* ── K-Means (petal_length × petal_width on Iris) ── */
function runKMeans(points, k) {
  const rng = mulberry32(42 + k * 7);
  // K-Means++ style init: pick first random, then farthest
  const idx = [Math.floor(rng() * points.length)];
  while (idx.length < k) {
    const dists = points.map(p => {
      let min = Infinity;
      idx.forEach(i => {
        const d = (p[0] - points[i][0]) ** 2 + (p[1] - points[i][1]) ** 2;
        if (d < min) min = d;
      });
      return min;
    });
    const total = dists.reduce((a, b) => a + b, 0);
    let r = rng() * total, chosen = 0;
    for (let i = 0; i < dists.length; i++) { r -= dists[i]; if (r <= 0) { chosen = i; break; } }
    idx.push(chosen);
  }
  let centroids = idx.map(i => [...points[i]]);

  for (let iter = 0; iter < 200; iter++) {
    const assignments = points.map(p => {
      let best = 0, bestD = Infinity;
      centroids.forEach((c, ci) => {
        const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2;
        if (d < bestD) { bestD = d; best = ci; }
      });
      return best;
    });
    const newC = Array.from({ length: k }, (_, ci) => {
      const pts = points.filter((_, i) => assignments[i] === ci);
      if (!pts.length) return centroids[ci];
      return [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
    });
    const moved = newC.some((c, i) => Math.abs(c[0] - centroids[i][0]) + Math.abs(c[1] - centroids[i][1]) > 1e-9);
    centroids = newC;
    if (!moved) break;
  }

  const labels = points.map(p => {
    let best = 0, bestD = Infinity;
    centroids.forEach((c, ci) => {
      const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2;
      if (d < bestD) { bestD = d; best = ci; }
    });
    return best;
  });

  const inertia = points.reduce((s, p, i) => {
    const c = centroids[labels[i]];
    return s + (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2;
  }, 0);

  return { labels, centroids, inertia };
}

/* ── DBSCAN ── */
function runDBSCAN(points, eps, minSamples) {
  const n = points.length;
  const labels = new Array(n).fill(-2); // -2 = unvisited
  let clusterId = 0;

  function neighbours(i) {
    const res = [];
    for (let j = 0; j < n; j++) {
      const d = Math.sqrt((points[i][0] - points[j][0]) ** 2 + (points[i][1] - points[j][1]) ** 2);
      if (d <= eps) res.push(j);
    }
    return res;
  }

  for (let i = 0; i < n; i++) {
    if (labels[i] !== -2) continue;
    const nb = neighbours(i);
    if (nb.length < minSamples) { labels[i] = -1; continue; } // noise
    labels[i] = clusterId;
    const seeds = [...nb];
    for (let si = 0; si < seeds.length; si++) {
      const q = seeds[si];
      if (labels[q] === -1) labels[q] = clusterId;
      if (labels[q] !== -2) continue;
      labels[q] = clusterId;
      const qnb = neighbours(q);
      if (qnb.length >= minSamples) qnb.forEach(x => { if (!seeds.includes(x)) seeds.push(x); });
    }
    clusterId++;
  }

  return labels;
}

/* ── Standardise (mean=0, std=1) ── */
function standardise(data) {
  const n = data.length, m = data[0].length;
  const means = Array.from({ length: m }, (_, j) => data.reduce((s, r) => s + r[j], 0) / n);
  const stds  = Array.from({ length: m }, (_, j) => {
    const v = data.reduce((s, r) => s + (r[j] - means[j]) ** 2, 0) / n;
    return Math.sqrt(v) || 1;
  });
  return data.map(row => row.map((v, j) => (v - means[j]) / stds[j]));
}

/* ── PCA (power method) ── */
function pca2(data) {
  // data: n×4 array of standardised values
  const n = data.length, p = data[0].length;
  // Covariance matrix
  const cov = Array.from({ length: p }, (_, i) =>
    Array.from({ length: p }, (_, j) =>
      data.reduce((s, r) => s + r[i] * r[j], 0) / (n - 1)
    )
  );

  function powerIter(cov, iters = 500, eps = 1e-12) {
    let v = Array.from({ length: p }, () => Math.random() - 0.5);
    let len = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
    v = v.map(x => x / len);
    let lambda = 0;
    for (let it = 0; it < iters; it++) {
      const Av = Array.from({ length: p }, (_, i) => cov[i].reduce((s, c, k) => s + c * v[k], 0));
      const newLambda = v.reduce((s, x, i) => s + x * Av[i], 0);
      len = Math.sqrt(Av.reduce((s, x) => s + x * x, 0));
      const newV = Av.map(x => x / (len || 1));
      if (Math.abs(newLambda - lambda) < eps) { lambda = newLambda; v = newV; break; }
      lambda = newLambda; v = newV;
    }
    return { eigvec: v, eigval: lambda };
  }

  const { eigvec: v1, eigval: l1 } = powerIter(cov);

  // Deflate
  const cov2 = cov.map((row, i) => row.map((c, j) => c - l1 * v1[i] * v1[j]));
  const { eigvec: v2, eigval: l2 } = powerIter(cov2);

  const totalVar = cov.reduce((s, _, i) => s + cov[i][i], 0);
  const proj = data.map(row => [
    row.reduce((s, x, i) => s + x * v1[i], 0),
    row.reduce((s, x, i) => s + x * v2[i], 0),
  ]);

  return { proj, varRatio: [l1 / totalVar, Math.abs(l2) / totalVar] };
}

/* ── Prepare Iris points ── */
const irisPoints = IRIS_DATA.map(d => [d.petal_length, d.petal_width]);

// Standardised 4D for DBSCAN and PCA
const iris4D = IRIS_DATA.map(d => [d.sepal_length, d.sepal_width, d.petal_length, d.petal_width]);
const iris4DScaled = standardise(iris4D);
// DBSCAN uses 2D scaled petal features for clarity
const iris2DScaled = standardise(IRIS_DATA.map(d => [d.petal_length, d.petal_width]));

/* ── SVG scatter helper ── */
function makeScatterAxes(svg, W, H, M, xLabel, yLabel, xDomain, yDomain) {
  const iW = W - M.l - M.r, iH = H - M.t - M.b;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

  const px = x => M.l + (x - xDomain[0]) / (xDomain[1] - xDomain[0]) * iW;
  const py = y => M.t + iH - (y - yDomain[0]) / (yDomain[1] - yDomain[0]) * iH;

  // Grid
  [0, .25, .5, .75, 1].forEach(t => {
    const y = M.t + iH * (1 - t);
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    g.setAttribute('x1', M.l); g.setAttribute('x2', M.l + iW);
    g.setAttribute('y1', y); g.setAttribute('y2', y);
    g.setAttribute('stroke', '#E2E8F0'); g.setAttribute('stroke-width', '1');
    svg.appendChild(g);
  });
  [0, .25, .5, .75, 1].forEach(t => {
    const x = M.l + iW * t;
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    g.setAttribute('x1', x); g.setAttribute('x2', x);
    g.setAttribute('y1', M.t); g.setAttribute('y2', M.t + iH);
    g.setAttribute('stroke', '#E2E8F0'); g.setAttribute('stroke-width', '1');
    svg.appendChild(g);
    const val = (xDomain[0] + t * (xDomain[1] - xDomain[0])).toFixed(1);
    const lbl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    lbl.setAttribute('x', x); lbl.setAttribute('y', M.t + iH + 14);
    lbl.setAttribute('text-anchor', 'middle'); lbl.setAttribute('font-size', '9');
    lbl.setAttribute('fill', '#94A3B8'); lbl.textContent = val;
    svg.appendChild(lbl);
  });
  [0, .25, .5, .75, 1].forEach(t => {
    const y = M.t + iH * (1 - t);
    const val = (yDomain[0] + t * (yDomain[1] - yDomain[0])).toFixed(1);
    const lbl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    lbl.setAttribute('x', M.l - 5); lbl.setAttribute('y', y + 3);
    lbl.setAttribute('text-anchor', 'end'); lbl.setAttribute('font-size', '9');
    lbl.setAttribute('fill', '#94A3B8'); lbl.textContent = val;
    svg.appendChild(lbl);
  });

  const axY = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  axY.setAttribute('x', 11); axY.setAttribute('y', M.t + iH / 2);
  axY.setAttribute('text-anchor', 'middle'); axY.setAttribute('font-size', '10');
  axY.setAttribute('fill', '#64748B'); axY.setAttribute('transform', `rotate(-90,11,${M.t + iH / 2})`);
  axY.textContent = yLabel; svg.appendChild(axY);

  const axX = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  axX.setAttribute('x', M.l + iW / 2); axX.setAttribute('y', H - 4);
  axX.setAttribute('text-anchor', 'middle'); axX.setAttribute('font-size', '10');
  axX.setAttribute('fill', '#64748B'); axX.textContent = xLabel; svg.appendChild(axX);

  return { px, py, iW, iH };
}

/* ── Section 1: K-Means ── */
(function initKMeans() {
  const W = 500, H = 340, M = { t: 20, r: 20, b: 40, l: 50 };
  const plMin = Math.min(...IRIS_DATA.map(d => d.petal_length));
  const plMax = Math.max(...IRIS_DATA.map(d => d.petal_length));
  const pwMin = Math.min(...IRIS_DATA.map(d => d.petal_width));
  const pwMax = Math.max(...IRIS_DATA.map(d => d.petal_width));
  const pad = 0.2;
  const xD = [plMin - pad, plMax + pad], yD = [pwMin - pad, pwMax + pad];

  const svg = document.getElementById('km-svg');
  const { px, py } = makeScatterAxes(svg, W, H, M, 'Petal Length (cm)', 'Petal Width (cm)', xD, yD);

  // Point elements (reuse)
  const dotGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  const centGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  svg.appendChild(dotGroup); svg.appendChild(centGroup);

  const dots = IRIS_DATA.map((d, i) => {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('cx', px(d.petal_length)); c.setAttribute('cy', py(d.petal_width));
    c.setAttribute('r', '4.5'); c.setAttribute('opacity', '0.75');
    dotGroup.appendChild(c);
    return c;
  });

  let showMode = 'clusters';

  function render(k) {
    const { labels, centroids } = runKMeans(irisPoints, k);

    // Update dots
    IRIS_DATA.forEach((d, i) => {
      if (showMode === 'species') {
        dots[i].setAttribute('fill', SPECIES_COLORS[d.species]);
        dots[i].setAttribute('stroke', 'white'); dots[i].setAttribute('stroke-width', '1');
      } else {
        dots[i].setAttribute('fill', CLUSTER_COLORS[labels[i] % CLUSTER_COLORS.length]);
        dots[i].setAttribute('stroke', 'white'); dots[i].setAttribute('stroke-width', '1');
      }
    });

    // Centroids
    while (centGroup.firstChild) centGroup.removeChild(centGroup.firstChild);
    if (showMode !== 'species') {
      centroids.forEach((c, ci) => {
        const el = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        el.setAttribute('x', px(c[0])); el.setAttribute('y', py(c[1]) + 5);
        el.setAttribute('text-anchor', 'middle'); el.setAttribute('font-size', '16');
        el.setAttribute('fill', CLUSTER_COLORS[ci]);
        el.setAttribute('stroke', 'white'); el.setAttribute('stroke-width', '3');
        el.setAttribute('paint-order', 'stroke');
        el.textContent = '★';
        centGroup.appendChild(el);
      });
    }

    // Sizes
    const sizes = {};
    labels.forEach(l => { sizes[l] = (sizes[l] || 0) + 1; });
    const sizesEl = document.getElementById('km-sizes');
    sizesEl.innerHTML = Object.entries(sizes).sort().map(([l, n]) =>
      `<div style="display:flex;align-items:center;gap:.5rem;margin-bottom:.3rem;">
        <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${CLUSTER_COLORS[l % CLUSTER_COLORS.length]};"></span>
        <span>Cluster ${+l + 1}: <strong>${n}</strong> points</span>
      </div>`
    ).join('');

    // Legend
    const legend = document.getElementById('km-legend');
    legend.innerHTML = '';
    if (showMode === 'species') {
      ['setosa', 'versicolor', 'virginica'].forEach(sp => {
        legend.innerHTML += `<span style="display:inline-flex;align-items:center;gap:.35rem;font-size:.8rem;font-weight:600;color:${SPECIES_COLORS[sp]};">
          <span style="width:10px;height:10px;border-radius:50%;background:${SPECIES_COLORS[sp]};display:inline-block;"></span>${sp}</span>`;
      });
    } else {
      Array.from({ length: k }, (_, ci) =>
        legend.innerHTML += `<span style="display:inline-flex;align-items:center;gap:.35rem;font-size:.8rem;font-weight:600;color:${CLUSTER_COLORS[ci]};">
          <span style="width:10px;height:10px;border-radius:50%;background:${CLUSTER_COLORS[ci]};display:inline-block;"></span>Cluster ${ci + 1}</span>`
      );
    }

    document.getElementById('km-hint').textContent =
      `k=${k}: ${k === 3 ? 'Matching the 3 species! Setosa separates cleanly; versicolor/virginica overlap.' : k < 3 ? 'Under-clustered — species are merged together.' : 'Over-clustered — species are split into sub-groups.'}`;
  }

  const kSlider = document.getElementById('k-slider');
  kSlider.addEventListener('input', () => {
    document.getElementById('k-val').textContent = kSlider.value;
    render(+kSlider.value);
  });

  document.getElementById('btn-clusters').addEventListener('click', () => {
    showMode = 'clusters';
    document.getElementById('btn-clusters').classList.add('active');
    document.getElementById('btn-species').classList.remove('active');
    render(+kSlider.value);
  });
  document.getElementById('btn-species').addEventListener('click', () => {
    showMode = 'species';
    document.getElementById('btn-species').classList.add('active');
    document.getElementById('btn-clusters').classList.remove('active');
    render(+kSlider.value);
  });

  render(3);

  // Elbow chart
  const ks = [1, 2, 3, 4, 5, 6, 7, 8];
  const inertias = ks.map(k => runKMeans(irisPoints, k).inertia);
  const EW = 500, EH = 220, EM = { t: 15, r: 20, b: 45, l: 65 };
  const eSvg = document.getElementById('elbow-svg');
  eSvg.setAttribute('viewBox', `0 0 ${EW} ${EH}`);
  const eiW = EW - EM.l - EM.r, eiH = EH - EM.t - EM.b;
  const minI = 0, maxI = Math.max(...inertias);
  const ex = ki => EM.l + ((ki - 1) / 7) * eiW;
  const ey = v => EM.t + eiH - (v / maxI) * eiH;

  // Grid
  [0, .25, .5, .75, 1].forEach(t => {
    const y = EM.t + eiH * (1 - t);
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    g.setAttribute('x1', EM.l); g.setAttribute('x2', EM.l + eiW);
    g.setAttribute('y1', y); g.setAttribute('y2', y);
    g.setAttribute('stroke', '#E2E8F0'); g.setAttribute('stroke-width', '1');
    eSvg.appendChild(g);
    const lbl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    lbl.setAttribute('x', EM.l - 5); lbl.setAttribute('y', y + 4);
    lbl.setAttribute('text-anchor', 'end'); lbl.setAttribute('font-size', '9');
    lbl.setAttribute('fill', '#94A3B8');
    lbl.textContent = Math.round(maxI * t);
    eSvg.appendChild(lbl);
  });

  // Axis labels
  const eyLbl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  eyLbl.setAttribute('x', 12); eyLbl.setAttribute('y', EM.t + eiH / 2);
  eyLbl.setAttribute('text-anchor', 'middle'); eyLbl.setAttribute('font-size', '10');
  eyLbl.setAttribute('fill', '#64748B'); eyLbl.setAttribute('transform', `rotate(-90,12,${EM.t + eiH / 2})`);
  eyLbl.textContent = 'Inertia'; eSvg.appendChild(eyLbl);

  const exLbl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  exLbl.setAttribute('x', EM.l + eiW / 2); exLbl.setAttribute('y', EH - 4);
  exLbl.setAttribute('text-anchor', 'middle'); exLbl.setAttribute('font-size', '10');
  exLbl.setAttribute('fill', '#64748B'); exLbl.textContent = 'Number of clusters (k)'; eSvg.appendChild(exLbl);

  // Line
  let linePath = '';
  ks.forEach((k, i) => { linePath += (i === 0 ? 'M' : 'L') + ex(k).toFixed(1) + ',' + ey(inertias[i]).toFixed(1); });
  const lp = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  lp.setAttribute('d', linePath); lp.setAttribute('fill', 'none');
  lp.setAttribute('stroke', '#4F46E5'); lp.setAttribute('stroke-width', '2.5');
  eSvg.appendChild(lp);

  // Dots + labels
  ks.forEach((k, i) => {
    const isElbow = k === 3;
    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('cx', ex(k)); dot.setAttribute('cy', ey(inertias[i]));
    dot.setAttribute('r', isElbow ? '7' : '5');
    dot.setAttribute('fill', isElbow ? '#EF4444' : '#4F46E5');
    dot.setAttribute('stroke', 'white'); dot.setAttribute('stroke-width', '2');
    eSvg.appendChild(dot);
    const lbl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    lbl.setAttribute('x', ex(k)); lbl.setAttribute('y', EM.t + eiH + 16);
    lbl.setAttribute('text-anchor', 'middle'); lbl.setAttribute('font-size', '10');
    lbl.setAttribute('fill', isElbow ? '#EF4444' : '#64748B');
    lbl.setAttribute('font-weight', isElbow ? '700' : '400');
    lbl.textContent = k; eSvg.appendChild(lbl);
  });

  // Elbow annotation
  const ann = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  ann.setAttribute('x', ex(3) + 8); ann.setAttribute('y', ey(inertias[2]) - 8);
  ann.setAttribute('font-size', '10'); ann.setAttribute('fill', '#EF4444'); ann.setAttribute('font-weight', '700');
  ann.textContent = '← elbow at k=3'; eSvg.appendChild(ann);
})();

/* ── Section 2: DBSCAN ── */
(function initDBSCAN() {
  const W = 500, H = 340, M = { t: 20, r: 20, b: 40, l: 60 };
  const pts = iris2DScaled;
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const xD = [Math.min(...xs) - 0.2, Math.max(...xs) + 0.2];
  const yD = [Math.min(...ys) - 0.2, Math.max(...ys) + 0.2];

  const svg = document.getElementById('dbscan-svg');
  const { px, py } = makeScatterAxes(svg, W, H, M, 'Petal Length (scaled)', 'Petal Width (scaled)', xD, yD);

  const dotGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  svg.appendChild(dotGroup);

  const circles = pts.map((p, i) => {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('cx', px(p[0])); c.setAttribute('cy', py(p[1]));
    c.setAttribute('r', '5'); c.setAttribute('opacity', '0.8');
    dotGroup.appendChild(c);
    return c;
  });

  const xMarks = pts.map((p, i) => {
    const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    t.setAttribute('cx', px(p[0])); t.setAttribute('cy', py(p[1]));
    t.setAttribute('text-anchor', 'middle'); t.setAttribute('font-size', '13');
    t.setAttribute('font-weight', '900'); t.setAttribute('fill', '#EF4444');
    t.setAttribute('display', 'none'); t.textContent = '×';
    dotGroup.appendChild(t);
    return t;
  });

  function render() {
    const eps = +document.getElementById('eps-slider').value;
    const minSamp = +document.getElementById('minsamp-slider').value;
    document.getElementById('eps-val').textContent = eps.toFixed(2);
    document.getElementById('minsamp-val').textContent = minSamp;

    const labels = runDBSCAN(pts, eps, minSamp);
    const nClusters = Math.max(0, Math.max(...labels) + 1);
    const nNoise = labels.filter(l => l === -1).length;

    pts.forEach((_, i) => {
      const isNoise = labels[i] === -1;
      circles[i].setAttribute('display', isNoise ? 'none' : '');
      circles[i].setAttribute('fill', CLUSTER_COLORS[labels[i] % CLUSTER_COLORS.length] || '#6366F1');
      circles[i].setAttribute('stroke', 'white'); circles[i].setAttribute('stroke-width', '1.5');
      xMarks[i].setAttribute('display', isNoise ? '' : 'none');
      xMarks[i].setAttribute('x', px(pts[i][0]));
      xMarks[i].setAttribute('y', py(pts[i][1]) + 5);
    });

    document.getElementById('dbscan-stats').innerHTML =
      `<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:.5rem;text-align:center;">
        <div><div style="font-size:.72rem;font-weight:700;color:var(--muted);text-transform:uppercase;">Clusters</div><div style="font-size:1.6rem;font-weight:900;color:#4F46E5;">${nClusters}</div></div>
        <div><div style="font-size:.72rem;font-weight:700;color:var(--muted);text-transform:uppercase;">Noise</div><div style="font-size:1.6rem;font-weight:900;color:#EF4444;">${nNoise}</div></div>
        <div><div style="font-size:.72rem;font-weight:700;color:var(--muted);text-transform:uppercase;">Noise %</div><div style="font-size:1.6rem;font-weight:900;color:#B45309;">${(nNoise / pts.length * 100).toFixed(0)}%</div></div>
      </div>`;
  }

  document.getElementById('eps-slider').addEventListener('input', render);
  document.getElementById('minsamp-slider').addEventListener('input', render);
  render();
})();

/* ── Section 3: PCA ── */
(function initPCA() {
  const { proj, varRatio } = pca2(iris4DScaled);

  const W = 500, H = 340, M = { t: 20, r: 20, b: 40, l: 60 };
  const xs = proj.map(p => p[0]), ys = proj.map(p => p[1]);
  const pad = 0.3;
  const xD = [Math.min(...xs) - pad, Math.max(...xs) + pad];
  const yD = [Math.min(...ys) - pad, Math.max(...ys) + pad];

  const svg = document.getElementById('pca-svg');
  const { px, py } = makeScatterAxes(svg, W, H, M,
    `PC1 (${(varRatio[0] * 100).toFixed(1)}%)`,
    `PC2 (${(varRatio[1] * 100).toFixed(1)}%)`,
    xD, yD
  );

  const dots = IRIS_DATA.map((d, i) => {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('cx', px(proj[i][0])); c.setAttribute('cy', py(proj[i][1]));
    c.setAttribute('r', '4.5'); c.setAttribute('stroke', 'white'); c.setAttribute('stroke-width', '1');
    svg.appendChild(c);
    return c;
  });

  let showSpecies = true;

  function renderPCA() {
    IRIS_DATA.forEach((d, i) => {
      dots[i].setAttribute('fill', showSpecies ? SPECIES_COLORS[d.species] : '#6366F1');
      dots[i].setAttribute('opacity', showSpecies ? '0.8' : '0.5');
    });
  }

  document.getElementById('pca-btn-species').addEventListener('click', () => {
    showSpecies = true;
    document.getElementById('pca-btn-species').classList.add('active');
    document.getElementById('pca-btn-blank').classList.remove('active');
    renderPCA();
  });
  document.getElementById('pca-btn-blank').addEventListener('click', () => {
    showSpecies = false;
    document.getElementById('pca-btn-blank').classList.add('active');
    document.getElementById('pca-btn-species').classList.remove('active');
    renderPCA();
  });

  renderPCA();

  // Explained variance bar chart
  const vSvg = document.getElementById('var-svg');
  const VW = 200, VH = 90;
  vSvg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);

  const components = varRatio.length >= 2 ? varRatio : [varRatio[0], 0.23];
  const cumulative = [components[0], components[0] + components[1]];
  const labels = ['PC1', 'PC2'];
  const bColors = ['#4F46E5', '#059669'];

  components.forEach((v, i) => {
    const bW = 60, bH = v * 65;
    const x = 20 + i * 90;
    const bar = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bar.setAttribute('x', x); bar.setAttribute('y', 70 - bH);
    bar.setAttribute('width', bW); bar.setAttribute('height', bH);
    bar.setAttribute('rx', '4'); bar.setAttribute('fill', bColors[i]); bar.setAttribute('opacity', '0.85');
    vSvg.appendChild(bar);
    const lbl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    lbl.setAttribute('x', x + bW / 2); lbl.setAttribute('y', 82);
    lbl.setAttribute('text-anchor', 'middle'); lbl.setAttribute('font-size', '11');
    lbl.setAttribute('fill', '#475569'); lbl.textContent = labels[i]; vSvg.appendChild(lbl);
    const pct = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    pct.setAttribute('x', x + bW / 2); pct.setAttribute('y', 70 - bH - 4);
    pct.setAttribute('text-anchor', 'middle'); pct.setAttribute('font-size', '10');
    pct.setAttribute('font-weight', '700'); pct.setAttribute('fill', bColors[i]);
    pct.textContent = (v * 100).toFixed(1) + '%'; vSvg.appendChild(pct);
  });

  // Table
  const tbody = document.getElementById('pca-var-table');
  let cum = 0;
  components.forEach((v, i) => {
    cum += v;
    const tr = document.createElement('tr');
    tr.style.borderBottom = i < components.length - 1 ? '1px solid var(--border)' : '';
    tr.innerHTML = `<td style="padding:.4rem .5rem;font-weight:600;">PC${i + 1}</td>
      <td style="text-align:right;padding:.4rem .5rem;">${(v * 100).toFixed(1)}%</td>
      <td style="text-align:right;padding:.4rem .5rem;color:var(--muted);">${(cum * 100).toFixed(1)}%</td>`;
    tbody.appendChild(tr);
  });
  const totalRow = document.createElement('tr');
  totalRow.style.borderTop = '2px solid var(--border)';
  totalRow.innerHTML = `<td style="padding:.4rem .5rem;font-weight:700;color:var(--accent);">Total</td>
    <td style="text-align:right;padding:.4rem .5rem;font-weight:700;color:var(--accent);">${(components.reduce((a,b)=>a+b,0)*100).toFixed(1)}%</td>
    <td></td>`;
  tbody.appendChild(totalRow);
})();

/* ── K-Means scenario buttons ── */
(function wireKMScenarios() {
  function setK(k) {
    const slider = document.getElementById('k-slider');
    slider.value = k;
    slider.dispatchEvent(new Event('input'));
  }
  document.getElementById('km-scene-1').addEventListener('click', () => setK(1));
  document.getElementById('km-scene-3').addEventListener('click', () => setK(3));
  document.getElementById('km-scene-8').addEventListener('click', () => setK(8));
})();

/* ── DBSCAN scenario buttons ── */
(function wireDBScenarios() {
  function setDB(eps, ms) {
    document.getElementById('eps-slider').value = eps;
    document.getElementById('minsamp-slider').value = ms;
    document.getElementById('eps-slider').dispatchEvent(new Event('input'));
  }
  document.getElementById('db-scene-noise').addEventListener('click', () => setDB(0.2, 5));
  document.getElementById('db-scene-good').addEventListener('click', () => setDB(0.5, 5));
  document.getElementById('db-scene-blob').addEventListener('click', () => setDB(1.5, 2));
})();

/* ── K-Means step-by-step ── */
(function initKMeansStepper() {
  const K = 3;
  const points = irisPoints; // petal_length × petal_width

  const W = 500, H = 300, M = { t: 20, r: 20, b: 35, l: 45 };
  const plMin = Math.min(...IRIS_DATA.map(d => d.petal_length));
  const plMax = Math.max(...IRIS_DATA.map(d => d.petal_length));
  const pwMin = Math.min(...IRIS_DATA.map(d => d.petal_width));
  const pwMax = Math.max(...IRIS_DATA.map(d => d.petal_width));
  const pad = 0.3;
  const xD = [plMin - pad, plMax + pad], yD = [pwMin - pad, pwMax + pad];

  const svg = document.getElementById('km-step-svg');
  const { px, py } = makeScatterAxes(svg, W, H, M, 'Petal Length (cm)', 'Petal Width (cm)', xD, yD);

  // Persistent dot + centroid layers
  const dotG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  const centG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  const lineG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  svg.appendChild(lineG); svg.appendChild(dotG); svg.appendChild(centG);

  const dots = points.map(() => {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('r', '4'); c.setAttribute('opacity', '0.7');
    c.setAttribute('stroke', 'white'); c.setAttribute('stroke-width', '1');
    dotG.appendChild(c);
    return c;
  });

  // KMeans++ initialiser
  function initCentroids(k, seed) {
    const rng = mulberry32(seed);
    const idx = [Math.floor(rng() * points.length)];
    while (idx.length < k) {
      const dists = points.map(p => {
        let min = Infinity;
        idx.forEach(i => { const d = (p[0]-points[i][0])**2+(p[1]-points[i][1])**2; if (d<min) min=d; });
        return min;
      });
      const total = dists.reduce((a,b)=>a+b,0);
      let r = rng()*total, chosen=0;
      for (let i=0;i<dists.length;i++){r-=dists[i];if(r<=0){chosen=i;break;}}
      idx.push(chosen);
    }
    return idx.map(i=>[...points[i]]);
  }

  function assign(centroids) {
    return points.map(p=>{
      let best=0,bestD=Infinity;
      centroids.forEach((c,ci)=>{const d=(p[0]-c[0])**2+(p[1]-c[1])**2;if(d<bestD){bestD=d;best=ci;}});
      return best;
    });
  }

  function updateCentroids(assignments, centroids) {
    return Array.from({length:K},(_,ci)=>{
      const pts=points.filter((_,i)=>assignments[i]===ci);
      if(!pts.length)return centroids[ci];
      return [pts.reduce((s,p)=>s+p[0],0)/pts.length, pts.reduce((s,p)=>s+p[1],0)/pts.length];
    });
  }

  let state = null;

  function renderState() {
    const { centroids, assignments, phase, iteration } = state;

    // Dots
    points.forEach((p, i) => {
      dots[i].setAttribute('cx', px(p[0])); dots[i].setAttribute('cy', py(p[1]));
      const col = phase === 'init'
        ? '#94A3B8'
        : CLUSTER_COLORS[assignments[i] % CLUSTER_COLORS.length];
      dots[i].setAttribute('fill', col);
    });

    // Centroid lines (show movement on update phase)
    while (lineG.firstChild) lineG.removeChild(lineG.firstChild);
    if (phase === 'updated' && state.prevCentroids) {
      state.prevCentroids.forEach((old, ci) => {
        const newC = centroids[ci];
        const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        l.setAttribute('x1', px(old[0])); l.setAttribute('y1', py(old[1]));
        l.setAttribute('x2', px(newC[0])); l.setAttribute('y2', py(newC[1]));
        l.setAttribute('stroke', CLUSTER_COLORS[ci]);
        l.setAttribute('stroke-width', '2'); l.setAttribute('stroke-dasharray', '4,3');
        l.setAttribute('opacity', '0.6');
        lineG.appendChild(l);
      });
    }

    // Centroids
    while (centG.firstChild) centG.removeChild(centG.firstChild);
    centroids.forEach((c, ci) => {
      const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      t.setAttribute('x', px(c[0])); t.setAttribute('y', py(c[1]) + 6);
      t.setAttribute('text-anchor', 'middle'); t.setAttribute('font-size', '18');
      t.setAttribute('fill', CLUSTER_COLORS[ci]);
      t.setAttribute('stroke', 'white'); t.setAttribute('stroke-width', '3');
      t.setAttribute('paint-order', 'stroke');
      t.textContent = '★'; centG.appendChild(t);
    });

    // Badge + description
    const badge = document.getElementById('km-step-badge');
    const desc = document.getElementById('km-step-desc');
    const phaseLabels = {
      init:      ['Initialised', 'Centroids (★) placed using K-Means++: the first centroid is random; each subsequent centroid is chosen to be as far as possible from existing ones. Points have no colour yet.'],
      assigned:  [`Iteration ${iteration} — Assign`, `Each point coloured by its <em>nearest</em> centroid. Some points near the boundaries may look like they belong to the wrong cluster — that's expected at this stage.`],
      updated:   [`Iteration ${iteration} — Update`, `Each centroid (★) moves to the <em>mean position</em> of its cluster. Dashed lines show how far each centroid shifted. Repeat to keep improving.`],
      converged: [`Converged after ${iteration} iterations`, `No point changed its cluster assignment — the algorithm has finished. This is the final grouping.`],
    };
    const [bText, dText] = phaseLabels[phase] || ['', ''];
    badge.textContent = bText;
    desc.innerHTML = `<strong>${bText}:</strong> ${dText}`;
    badge.style.background = phase === 'converged' ? '#D1FAE5' : 'var(--accent-bg)';
    badge.style.color = phase === 'converged' ? '#065F46' : 'var(--accent-dark)';

    document.getElementById('km-step-next').disabled = phase === 'converged';
    document.getElementById('km-step-run').disabled = phase === 'converged';
  }

  function reset() {
    state = {
      centroids: initCentroids(K, 42),
      prevCentroids: null,
      assignments: new Array(points.length).fill(0),
      phase: 'init',
      iteration: 0,
      converged: false,
    };
    renderState();
  }

  function step() {
    if (!state || state.converged) return;
    if (state.phase === 'init' || state.phase === 'updated') {
      const newAss = assign(state.centroids);
      const changed = newAss.some((a, i) => a !== state.assignments[i]);
      state.assignments = newAss;
      state.iteration++;
      if (!changed && state.phase === 'updated') {
        state.phase = 'converged';
        state.converged = true;
      } else {
        state.phase = 'assigned';
      }
    } else if (state.phase === 'assigned') {
      state.prevCentroids = state.centroids.map(c => [...c]);
      state.centroids = updateCentroids(state.assignments, state.centroids);
      state.phase = 'updated';
    }
    renderState();
  }

  function runAll() {
    while (!state.converged) step();
  }

  document.getElementById('km-step-reset').addEventListener('click', reset);
  document.getElementById('km-step-next').addEventListener('click', step);
  document.getElementById('km-step-run').addEventListener('click', runAll);

  reset();
})();
