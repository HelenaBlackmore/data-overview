document.addEventListener('DOMContentLoaded', () => {
  initScatterPlot();
  initR2Viz();
  initPolyRegression();
  initIrisRegression();
});

// ── Toy scatter plot: MAE / MSE / RMSE ──────────────────────────────────────

function initScatterPlot() {
  const data = [
    { id: 0, x: 1,  pred: 1.7, actual: 2.1 },
    { id: 1, x: 2,  pred: 2.6, actual: 2.8 },
    { id: 2, x: 3,  pred: 3.5, actual: 4.1 },
    { id: 3, x: 4,  pred: 4.4, actual: 4.1 },
    { id: 4, x: 5,  pred: 5.3, actual: 5.7 },
    { id: 5, x: 6,  pred: 6.2, actual: 5.9 },
    { id: 6, x: 7,  pred: 7.1, actual: 7.6 },
    { id: 7, x: 8,  pred: 8.0, actual: 7.7 },
    { id: 8, x: 9,  pred: 8.9, actual: 9.4 },
    { id: 9, x: 10, pred: 9.8, actual: 9.6 },
  ];

  let outlierActive = false;
  const outlierActual = { actual: 10.8 };

  const container = document.getElementById('scatter-plot');
  const margin = { top: 20, right: 20, bottom: 44, left: 48 };
  const W = Math.min(520, container.clientWidth || 520) - margin.left - margin.right;
  const H = 300 - margin.top - margin.bottom;

  const svg = d3.select('#scatter-plot').append('svg')
    .attr('viewBox', `0 0 ${W + margin.left + margin.right} ${H + margin.top + margin.bottom}`)
    .attr('width', '100%')
    .append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  const xSc = d3.scaleLinear().domain([0, 11]).range([0, W]);
  const ySc = d3.scaleLinear().domain([0, 12]).range([H, 0]);

  const addGrid = () => {
    svg.append('g').attr('transform', `translate(0,${H})`)
      .call(d3.axisBottom(xSc).ticks(11).tickSize(-H).tickFormat(''))
      .call(g => { g.select('.domain').remove(); g.selectAll('.tick line').attr('stroke','#E2E8F0'); });
    svg.append('g')
      .call(d3.axisLeft(ySc).ticks(8).tickSize(-W).tickFormat(''))
      .call(g => { g.select('.domain').remove(); g.selectAll('.tick line').attr('stroke','#E2E8F0'); });
  };
  addGrid();

  svg.append('g').attr('transform', `translate(0,${H})`)
    .call(d3.axisBottom(xSc).ticks(10))
    .call(g => { g.select('.domain').attr('stroke','#CBD5E1'); g.selectAll('.tick text').attr('fill','#64748B').attr('font-size','11px'); });
  svg.append('g').call(d3.axisLeft(ySc).ticks(8))
    .call(g => { g.select('.domain').attr('stroke','#CBD5E1'); g.selectAll('.tick text').attr('fill','#64748B').attr('font-size','11px'); });

  svg.append('text').attr('x',W/2).attr('y',H+38).attr('text-anchor','middle').attr('fill','#64748B').attr('font-size','12px').text('Sample index');
  svg.append('text').attr('transform','rotate(-90)').attr('x',-H/2).attr('y',-36).attr('text-anchor','middle').attr('fill','#64748B').attr('font-size','12px').text('Value');

  const leg = svg.append('g').attr('transform', `translate(${W-145},4)`);
  leg.append('circle').attr('cx',8).attr('cy',8).attr('r',6).attr('fill','#3B82F6');
  leg.append('text').attr('x',18).attr('y',12).attr('font-size','11px').attr('fill','#64748B').text('Actual (drag me!)');
  leg.append('rect').attr('x',4).attr('y',22).attr('width',9).attr('height',9).attr('rx',2).attr('fill','#F97316');
  leg.append('text').attr('x',18).attr('y',31).attr('font-size','11px').attr('fill','#64748B').text('Predicted');

  svg.append('path').datum(data).attr('fill','none').attr('stroke','#F97316').attr('stroke-width',2).attr('stroke-dasharray','6,3')
    .attr('d', d3.line().x(d => xSc(d.x)).y(d => ySc(d.pred)));

  const gResiduals = svg.append('g');
  const gPredDots  = svg.append('g');
  const gActual    = svg.append('g');

  function activeData() {
    if (!outlierActive) return data;
    return data.map(d => d.x === 5 ? { ...d, actual: outlierActual.actual, id: 10 } : d);
  }

  const drag = d3.drag()
    .on('start', function () { d3.select(this).attr('cursor','grabbing').raise(); })
    .on('drag', function (event, d) {
      const newY = ySc.invert(Math.max(0, Math.min(H, event.y)));
      if (outlierActive && d.id === 10) {
        outlierActual.actual = Math.max(0.2, Math.min(11.8, newY));
      } else {
        const pt = data.find(p => p.id === d.id);
        if (pt) pt.actual = Math.max(0.2, Math.min(11.8, newY));
      }
      redraw();
    })
    .on('end', function () { d3.select(this).attr('cursor','grab'); });

  function redraw() {
    const pts = activeData();
    const res = pts.map(d => d.actual - d.pred);
    const mae  = d3.mean(res.map(r => Math.abs(r)));
    const mse  = d3.mean(res.map(r => r * r));
    const rmse = Math.sqrt(mse);
    document.getElementById('mae-val').textContent  = mae.toFixed(2);
    document.getElementById('mse-val').textContent  = mse.toFixed(2);
    document.getElementById('rmse-val').textContent = rmse.toFixed(2);

    gResiduals.selectAll('line').data(pts, d => d.id).join('line')
      .attr('x1', d => xSc(d.x)).attr('x2', d => xSc(d.x))
      .attr('y1', d => ySc(d.pred)).attr('y2', d => ySc(d.actual))
      .attr('stroke', d => d.actual >= d.pred ? '#3B82F6' : '#EF4444')
      .attr('stroke-width',2).attr('stroke-dasharray','4,3').attr('opacity',.75);

    gPredDots.selectAll('rect').data(pts, d => d.id).join('rect')
      .attr('x', d => xSc(d.x)-5).attr('y', d => ySc(d.pred)-5)
      .attr('width',10).attr('height',10).attr('rx',2).attr('fill','#F97316').attr('opacity',.9);

    gActual.selectAll('circle').data(pts, d => d.id).join('circle')
      .attr('r',8).attr('cursor','grab')
      .attr('cx', d => xSc(d.x)).attr('cy', d => ySc(d.actual))
      .attr('fill', d => d.id === 10 ? '#EF4444' : '#3B82F6')
      .attr('stroke','white').attr('stroke-width',2.5)
      .call(drag);
  }

  document.getElementById('outlier-btn').addEventListener('click', function () {
    outlierActive = !outlierActive;
    this.textContent = outlierActive ? '− Remove Outlier' : '+ Add Outlier';
    this.classList.toggle('danger-active', outlierActive);
    document.getElementById('outlier-explainer').style.display = outlierActive ? 'block' : 'none';
    redraw();
  });

  redraw();
}

// ── R² visualization ─────────────────────────────────────────────────────────

function initR2Viz() {
  const rawData = [
    {x:1,actual:2.1},{x:2,actual:2.8},{x:3,actual:4.1},{x:4,actual:4.1},{x:5,actual:5.7},
    {x:6,actual:5.9},{x:7,actual:7.6},{x:8,actual:7.7},{x:9,actual:9.4},{x:10,actual:9.6},
  ];
  rawData.forEach(d => { d.pred = 0.9 * d.x + 0.8; });

  const mean  = d3.mean(rawData, d => d.actual);
  const ssTot = d3.sum(rawData, d => (d.actual - mean) ** 2);
  const ssRes = d3.sum(rawData, d => (d.actual - d.pred) ** 2);
  const r2    = 1 - ssRes / ssTot;

  const container = document.getElementById('r2-plot');
  const margin = { top: 20, right: 20, bottom: 44, left: 48 };
  const W = Math.min(520, container.clientWidth || 520) - margin.left - margin.right;
  const H = 280 - margin.top - margin.bottom;

  const svg = d3.select('#r2-plot').append('svg')
    .attr('viewBox', `0 0 ${W + margin.left + margin.right} ${H + margin.top + margin.bottom}`)
    .attr('width', '100%')
    .append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  const xSc = d3.scaleLinear().domain([0, 11]).range([0, W]);
  const ySc = d3.scaleLinear().domain([0, 12]).range([H, 0]);

  svg.append('g').attr('transform', `translate(0,${H})`)
    .call(d3.axisBottom(xSc).ticks(11).tickSize(-H).tickFormat(''))
    .call(g => { g.select('.domain').remove(); g.selectAll('.tick line').attr('stroke','#E2E8F0'); });
  svg.append('g')
    .call(d3.axisLeft(ySc).ticks(8).tickSize(-W).tickFormat(''))
    .call(g => { g.select('.domain').remove(); g.selectAll('.tick line').attr('stroke','#E2E8F0'); });

  svg.append('g').attr('transform', `translate(0,${H})`).call(d3.axisBottom(xSc).ticks(10))
    .call(g => { g.select('.domain').attr('stroke','#CBD5E1'); g.selectAll('.tick text').attr('fill','#64748B').attr('font-size','11px'); });
  svg.append('g').call(d3.axisLeft(ySc).ticks(8))
    .call(g => { g.select('.domain').attr('stroke','#CBD5E1'); g.selectAll('.tick text').attr('fill','#64748B').attr('font-size','11px'); });

  svg.append('text').attr('x',W/2).attr('y',H+38).attr('text-anchor','middle').attr('fill','#64748B').attr('font-size','12px').text('Sample index');
  svg.append('text').attr('transform','rotate(-90)').attr('x',-H/2).attr('y',-36).attr('text-anchor','middle').attr('fill','#64748B').attr('font-size','12px').text('Value');

  const meanLine = svg.append('line')
    .attr('x1',xSc(0.5)).attr('x2',xSc(10.5)).attr('y1',ySc(mean)).attr('y2',ySc(mean))
    .attr('stroke','#EF4444').attr('stroke-width',2.5).attr('stroke-dasharray','8,4').attr('opacity',0);
  const regLine = svg.append('line')
    .attr('x1',xSc(0.5)).attr('x2',xSc(10.5)).attr('y1',ySc(0.9*0.5+0.8)).attr('y2',ySc(0.9*10.5+0.8))
    .attr('stroke','#F97316').attr('stroke-width',2.5).attr('stroke-dasharray','6,3').attr('opacity',0);

  const gVarLines = svg.append('g');

  svg.selectAll('circle.r2-dot').data(rawData).enter().append('circle').attr('class','r2-dot')
    .attr('cx', d => xSc(d.x)).attr('cy', d => ySc(d.actual))
    .attr('r',7).attr('fill','#3B82F6').attr('stroke','white').attr('stroke-width',2.5);

  function showMode(mode) {
    gVarLines.selectAll('*').remove();
    meanLine.transition().duration(200).attr('opacity', mode === 'mean' ? 1 : 0);
    regLine.transition().duration(200).attr('opacity', mode === 'model' ? 1 : 0);

    if (mode !== 'none') {
      const refY  = d => mode === 'mean' ? ySc(mean) : ySc(d.pred);
      const color = mode === 'mean' ? '#EF4444' : '#F97316';
      gVarLines.selectAll('line').data(rawData).enter().append('line')
        .attr('x1', d => xSc(d.x)).attr('x2', d => xSc(d.x))
        .attr('y1', d => ySc(d.actual)).attr('y2', refY)
        .attr('stroke', color).attr('stroke-width',2).attr('stroke-dasharray','4,3').attr('opacity',.8);
    }

    const show = mode !== 'none';
    document.getElementById('r2-ss-display').style.display = show ? 'block' : 'none';
    document.getElementById('r2-val').textContent = show ? r2.toFixed(4) : '—';
    if (show) {
      document.getElementById('ss-tot-val').textContent = ssTot.toFixed(2);
      document.getElementById('ss-res-val').textContent = mode === 'model' ? ssRes.toFixed(2) : '—';
    }
    const hints = {
      none:  'Click a button above to see the variance components.',
      mean:  'Red lines = distance from each point to the mean (SS_tot). This is what a "predict the mean" model has to explain.',
      model: 'Orange lines = residuals from the prediction line (SS_res). R² = 1 − SS_res/SS_tot.',
    };
    document.getElementById('r2-hint').textContent = hints[mode];
  }

  ['none','mean','model'].forEach(m => {
    document.getElementById(`r2-btn-${m}`).addEventListener('click', () => {
      ['none','mean','model'].forEach(b => document.getElementById(`r2-btn-${b}`).classList.toggle('active', b === m));
      showMode(m);
    });
  });

  showMode('none');
}

// ── Polynomial Regression ────────────────────────────────────────────────────

function initPolyRegression() {
  // Seeded PRNG — same mulberry32 pattern used across the site
  function mulberry32(seed) {
    return function() {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const rng = mulberry32(17);

  // 20 noisy samples from sin(1.5x) on [0, 4]
  const rawData = Array.from({ length: 20 }, (_, i) => {
    const x = (i / 19) * 4;
    const y = Math.sin(1.5 * x) + (rng() - 0.5) * 0.55;
    return { x, y };
  });

  // Fit polynomial of given degree via normal equations + Gaussian elimination
  function fitPoly(xs, ys, deg) {
    const d = deg + 1;
    const n = xs.length;
    // Build XtX and Xty
    const XtX = Array.from({ length: d }, () => new Array(d).fill(0));
    const Xty = new Array(d).fill(0);
    for (let i = 0; i < n; i++) {
      const row = Array.from({ length: d }, (_, j) => Math.pow(xs[i], j));
      for (let j = 0; j < d; j++) {
        Xty[j] += row[j] * ys[i];
        for (let k = 0; k < d; k++) XtX[j][k] += row[j] * row[k];
      }
    }
    // Augmented matrix for Gaussian elimination
    const A = XtX.map((row, i) => [...row, Xty[i]]);
    for (let col = 0; col < d; col++) {
      // Partial pivoting
      let maxRow = col;
      for (let r = col + 1; r < d; r++) {
        if (Math.abs(A[r][col]) > Math.abs(A[maxRow][col])) maxRow = r;
      }
      [A[col], A[maxRow]] = [A[maxRow], A[col]];
      for (let r = col + 1; r < d; r++) {
        const f = A[r][col] / A[col][col];
        for (let k = col; k <= d; k++) A[r][k] -= f * A[col][k];
      }
    }
    // Back substitution
    const beta = new Array(d).fill(0);
    for (let i = d - 1; i >= 0; i--) {
      beta[i] = A[i][d];
      for (let j = i + 1; j < d; j++) beta[i] -= A[i][j] * beta[j];
      beta[i] /= A[i][i];
    }
    return beta;
  }

  function polyVal(beta, x) {
    return beta.reduce((s, b, i) => s + b * Math.pow(x, i), 0);
  }

  const container = document.getElementById('poly-plot');
  if (!container) return;

  const margin = { top: 16, right: 20, bottom: 48, left: 48 };
  const W = Math.min(520, container.clientWidth || 520) - margin.left - margin.right;
  const H = 300 - margin.top - margin.bottom;

  const svg = d3.select('#poly-plot').append('svg')
    .attr('viewBox', `0 0 ${W + margin.left + margin.right} ${H + margin.top + margin.bottom}`)
    .attr('width', '100%')
    .append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  const xSc = d3.scaleLinear().domain([-0.1, 4.1]).range([0, W]);
  const ySc = d3.scaleLinear().domain([-1.6, 1.8]).range([H, 0]);

  // Grid
  svg.append('g').attr('transform', `translate(0,${H})`)
    .call(d3.axisBottom(xSc).ticks(5).tickSize(-H).tickFormat(''))
    .call(g => { g.select('.domain').remove(); g.selectAll('.tick line').attr('stroke', '#E2E8F0'); });
  svg.append('g')
    .call(d3.axisLeft(ySc).ticks(6).tickSize(-W).tickFormat(''))
    .call(g => { g.select('.domain').remove(); g.selectAll('.tick line').attr('stroke', '#E2E8F0'); });

  // Axes
  svg.append('g').attr('transform', `translate(0,${H})`)
    .call(d3.axisBottom(xSc).ticks(5))
    .call(g => { g.select('.domain').attr('stroke', '#CBD5E1'); g.selectAll('.tick text').attr('fill', '#64748B').attr('font-size', '11px'); });
  svg.append('g').call(d3.axisLeft(ySc).ticks(6))
    .call(g => { g.select('.domain').attr('stroke', '#CBD5E1'); g.selectAll('.tick text').attr('fill', '#64748B').attr('font-size', '11px'); });

  svg.append('text').attr('x', W / 2).attr('y', H + 42).attr('text-anchor', 'middle').attr('fill', '#64748B').attr('font-size', '12px').text('x');
  svg.append('text').attr('transform', 'rotate(-90)').attr('x', -H / 2).attr('y', -36).attr('text-anchor', 'middle').attr('fill', '#64748B').attr('font-size', '12px').text('y');

  // True underlying curve (faint)
  const truePoints = d3.range(0, 4.01, 0.05).map(x => ({ x, y: Math.sin(1.5 * x) }));
  svg.append('path').datum(truePoints).attr('fill', 'none')
    .attr('stroke', '#CBD5E1').attr('stroke-width', 1.5).attr('stroke-dasharray', '6,4')
    .attr('d', d3.line().x(d => xSc(d.x)).y(d => ySc(d.y)));

  // Fit curve path (will be updated)
  const fitPath = svg.append('path').attr('fill', 'none').attr('stroke-width', 2.5).attr('stroke-linejoin', 'round');

  // Data points on top
  svg.selectAll('circle.poly-dot').data(rawData).enter().append('circle').attr('class', 'poly-dot')
    .attr('cx', d => xSc(d.x)).attr('cy', d => ySc(d.y))
    .attr('r', 5).attr('fill', '#4F46E5').attr('stroke', 'white').attr('stroke-width', 1.5).attr('opacity', 0.85);

  // Legend
  const leg = svg.append('g').attr('transform', `translate(${W - 130}, 4)`);
  leg.append('line').attr('x1', 0).attr('y1', 6).attr('x2', 16).attr('y2', 6).attr('stroke', '#CBD5E1').attr('stroke-width', 1.5).attr('stroke-dasharray', '5,3');
  leg.append('text').attr('x', 20).attr('y', 10).attr('font-size', '11px').attr('fill', '#94A3B8').text('True curve');
  leg.append('line').attr('x1', 0).attr('y1', 22).attr('x2', 16).attr('y2', 22).attr('stroke', '#059669').attr('stroke-width', 2.5).attr('id', 'poly-leg-line');
  leg.append('text').attr('x', 20).attr('y', 26).attr('font-size', '11px').attr('fill', '#64748B').text('Fitted curve');
  leg.append('circle').attr('cx', 8).attr('cy', 38).attr('r', 5).attr('fill', '#4F46E5').attr('stroke', 'white').attr('stroke-width', 1.5);
  leg.append('text').attr('x', 20).attr('y', 42).attr('font-size', '11px').attr('fill', '#64748B').text('Training data');

  const CURVE_COLORS = { 1: '#64748B', 2: '#B45309', 3: '#059669', 4: '#059669', 5: '#4F46E5', 7: '#F97316', 9: '#DB2777' };

  function update(deg) {
    const xs = rawData.map(d => d.x);
    const ys = rawData.map(d => d.y);
    const beta = fitPoly(xs, ys, deg);

    const preds = rawData.map(d => polyVal(beta, d.x));
    const yMean = ys.reduce((a, b) => a + b, 0) / ys.length;
    const ssTot = ys.reduce((s, y) => s + (y - yMean) ** 2, 0);
    const ssRes = ys.reduce((s, y, i) => s + (y - preds[i]) ** 2, 0);
    const r2   = Math.max(0, 1 - ssRes / ssTot);
    const rmse = Math.sqrt(ssRes / ys.length);

    document.getElementById('poly-r2').textContent   = r2.toFixed(4);
    document.getElementById('poly-rmse').textContent = rmse.toFixed(4);

    // Formula (show first 4 terms to keep it readable)
    const terms = beta.slice(0, Math.min(deg + 1, 6)).map((b, i) => {
      const sign = i === 0 ? '' : b >= 0 ? ' + ' : ' − ';
      const val  = Math.abs(b).toFixed(3);
      if (i === 0) return val;
      if (i === 1) return `${sign}${val}x`;
      return `${sign}${val}x^${i}`;
    }).join('');
    const trunc = deg >= 6 ? ' + …' : '';
    document.getElementById('poly-formula').textContent = `ŷ = ${terms}${trunc}`;

    // Verdict
    const verdictEl = document.getElementById('poly-verdict');
    let msg, bg, col;
    if (deg === 1) {
      msg = 'Underfitting — the straight line can\'t capture the curve. Too simple.';
      bg = '#F1F5F9'; col = '#475569';
    } else if (deg <= 5) {
      msg = deg <= 4
        ? 'Good fit — the curve follows the true pattern without chasing noise.'
        : 'Still a good fit — slightly more flexible but not yet overfitting.';
      bg = '#DCFCE7'; col = '#166534';
    } else {
      msg = 'Overfitting — the curve twists to hit every training point. R² looks great here, but it will fail on new data.';
      bg = '#FEE2E2'; col = '#991B1B';
    }
    verdictEl.textContent = msg;
    verdictEl.style.background = bg;
    verdictEl.style.color = col;

    // Draw the fit curve
    const color = CURVE_COLORS[deg] || '#4F46E5';
    const curvePoints = d3.range(-0.05, 4.1, 0.025).map(x => ({ x, y: polyVal(beta, x) }));
    fitPath.datum(curvePoints)
      .attr('stroke', color)
      .attr('d', d3.line().x(d => xSc(d.x)).y(d => ySc(Math.max(-2, Math.min(2.5, d.y)))).defined(d => isFinite(d.y)));

    // Update legend line colour
    document.getElementById('poly-leg-line').setAttribute('stroke', color);
  }

  // Wire up degree buttons
  document.querySelectorAll('.poly-deg').forEach(btn => {
    btn.addEventListener('click', function() {
      document.querySelectorAll('.poly-deg').forEach(b => b.classList.remove('active'));
      this.classList.add('active');
      update(+this.dataset.deg);
    });
  });

  update(3); // default degree
}

// ── Iris Regression ──────────────────────────────────────────────────────────

function initIrisRegression() {
  if (!window.IRIS_DATA) return;
  const data    = window.IRIS_DATA;
  const colors  = window.IRIS_COLORS;
  const tooltip = document.getElementById('iris-tooltip');

  // Compute linear regression: petal_width (X) → petal_length (Y)
  const xMean = d3.mean(data, d => d.petal_width);
  const yMean = d3.mean(data, d => d.petal_length);
  const slope = d3.sum(data, d => (d.petal_width - xMean) * (d.petal_length - yMean)) /
                d3.sum(data, d => (d.petal_width - xMean) ** 2);
  const intercept = yMean - slope * xMean;

  data.forEach(d => { d._pred_len = slope * d.petal_width + intercept; });

  const residuals = data.map(d => d.petal_length - d._pred_len);
  const mae  = d3.mean(residuals.map(r => Math.abs(r)));
  const mse  = d3.mean(residuals.map(r => r * r));
  const rmse = Math.sqrt(mse);
  const ssTot = d3.sum(data, d => (d.petal_length - yMean) ** 2);
  const ssRes = d3.sum(residuals, r => r * r);
  const r2 = 1 - ssRes / ssTot;

  document.getElementById('iris-mae').textContent  = mae.toFixed(4);
  document.getElementById('iris-mse').textContent  = mse.toFixed(4);
  document.getElementById('iris-rmse').textContent = rmse.toFixed(4);
  document.getElementById('iris-r2').textContent   = r2.toFixed(4);
  document.getElementById('iris-reg-info').innerHTML =
    `Fitted line: petal_length = <strong>${slope.toFixed(3)}</strong> × petal_width + <strong>${intercept.toFixed(3)}</strong><br>` +
    `<span style="color:var(--muted)">R² = ${r2.toFixed(4)} — the model explains ${(r2*100).toFixed(1)}% of variance in petal length.</span>`;

  // Draw scatter plot
  const container = document.getElementById('iris-reg-plot');
  const margin = { top: 16, right: 20, bottom: 52, left: 52 };
  const W = Math.min(520, container.clientWidth || 520) - margin.left - margin.right;
  const H = 320 - margin.top - margin.bottom;

  const svg = d3.select('#iris-reg-plot').append('svg')
    .attr('viewBox', `0 0 ${W+margin.left+margin.right} ${H+margin.top+margin.bottom}`)
    .attr('width', '100%')
    .append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  const xSc = d3.scaleLinear().domain([0, 2.7]).range([0, W]);
  const ySc = d3.scaleLinear().domain([0.8, 7.2]).range([H, 0]);

  svg.append('g').attr('transform', `translate(0,${H})`).call(d3.axisBottom(xSc).ticks(6).tickSize(-H).tickFormat('')).call(g => { g.select('.domain').remove(); g.selectAll('.tick line').attr('stroke','#E2E8F0'); });
  svg.append('g').call(d3.axisLeft(ySc).ticks(7).tickSize(-W).tickFormat('')).call(g => { g.select('.domain').remove(); g.selectAll('.tick line').attr('stroke','#E2E8F0'); });

  svg.append('g').attr('transform', `translate(0,${H})`).call(d3.axisBottom(xSc).ticks(6))
    .call(g => { g.select('.domain').attr('stroke','#CBD5E1'); g.selectAll('.tick text').attr('fill','#64748B').attr('font-size','11px'); });
  svg.append('g').call(d3.axisLeft(ySc).ticks(7))
    .call(g => { g.select('.domain').attr('stroke','#CBD5E1'); g.selectAll('.tick text').attr('fill','#64748B').attr('font-size','11px'); });

  svg.append('text').attr('x',W/2).attr('y',H+44).attr('text-anchor','middle').attr('fill','#64748B').attr('font-size','12px').text('Petal Width (cm)');
  svg.append('text').attr('transform','rotate(-90)').attr('x',-H/2).attr('y',-42).attr('text-anchor','middle').attr('fill','#64748B').attr('font-size','12px').text('Petal Length (cm)');

  // Regression line
  const x0 = 0, x1 = 2.6;
  svg.append('line')
    .attr('x1',xSc(x0)).attr('y1',ySc(slope*x0+intercept))
    .attr('x2',xSc(x1)).attr('y2',ySc(slope*x1+intercept))
    .attr('stroke','#4F46E5').attr('stroke-width',2.5).attr('stroke-dasharray','6,3').attr('opacity',.8);

  // Data points
  svg.selectAll('circle').data(data).enter().append('circle')
    .attr('cx', d => xSc(d.petal_width))
    .attr('cy', d => ySc(d.petal_length))
    .attr('r', 4.5).attr('fill', d => colors[d.species])
    .attr('stroke','white').attr('stroke-width',1).attr('opacity',.78)
    .on('mouseover', function(event, d) {
      d3.select(this).attr('r',7).attr('stroke-width',2).raise();
      document.getElementById('tt-species').textContent = d.species;
      document.getElementById('tt-species').style.color = colors[d.species];
      document.getElementById('tt-sl').textContent = `Petal Width: ${d.petal_width} cm`;
      document.getElementById('tt-sw').textContent = `Petal Length: ${d.petal_length} cm`;
      document.getElementById('tt-pl').textContent = `Predicted: ${d._pred_len.toFixed(2)} cm`;
      document.getElementById('tt-pw').textContent = `Residual: ${(d.petal_length - d._pred_len).toFixed(2)} cm`;
      tooltip.style.display = 'block';
    })
    .on('mousemove', function(event) {
      tooltip.style.left = (event.clientX + 14) + 'px';
      tooltip.style.top  = (event.clientY - 10) + 'px';
    })
    .on('mouseout', function() {
      d3.select(this).attr('r',4.5).attr('stroke-width',1);
      tooltip.style.display = 'none';
    });

  // Legend
  const leg = svg.append('g').attr('transform', `translate(${W-115},4)`);
  const species = window.IRIS_SPECIES;
  species.forEach((sp, i) => {
    leg.append('circle').attr('cx',6).attr('cy',6+i*18).attr('r',5).attr('fill',colors[sp]);
    leg.append('text').attr('x',16).attr('y',10+i*18).attr('font-size','11px').attr('fill','#64748B').text(sp);
  });
  leg.append('line').attr('x1',0).attr('y1',6+3*18).attr('x2',14).attr('y2',6+3*18).attr('stroke','#4F46E5').attr('stroke-width',2).attr('stroke-dasharray','5,3');
  leg.append('text').attr('x',16).attr('y',10+3*18).attr('font-size','11px').attr('fill','#64748B').text('Regression line');
}
