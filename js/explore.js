// ── Species filter state (shared across all plots) ───────────────────────────
const activeSpecies = new Set(['setosa', 'versicolor', 'virginica']);

document.addEventListener('DOMContentLoaded', () => {
  const data = window.IRIS_DATA;
  initSpeciesFilter(data);
  initScatter(data);
  initCorrelation(data);
  initHistograms(data);
  renderStatsTable(data);
});

// ── Species Filter ────────────────────────────────────────────────────────────

function initSpeciesFilter(data) {
  document.querySelectorAll('.sp-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const sp = btn.dataset.sp;
      if (activeSpecies.has(sp)) {
        if (activeSpecies.size === 1) return;   // always keep at least one
        activeSpecies.delete(sp);
        btn.classList.remove('active');
      } else {
        activeSpecies.add(sp);
        btn.classList.add('active');
      }
      syncFilterCount(data);
      applySpeciesFilter();
    });
  });
  syncFilterCount(data);
}

function syncFilterCount(data) {
  const n  = data.filter(d => activeSpecies.has(d.species)).length;
  const el = document.getElementById('filter-count');
  if (el) {
    el.textContent = n === data.length
      ? `Showing all ${data.length} samples`
      : `Showing ${n} of ${data.length} samples`;
  }
}

// Live DOM queries — always finds current elements regardless of when they were created
function applySpeciesFilter() {
  // Main scatter
  d3.select('#iris-scatter').selectAll('circle')
    .attr('opacity',        d => activeSpecies.has(d.species) ? 0.82 : 0)
    .attr('pointer-events', d => activeSpecies.has(d.species) ? 'all' : 'none');

  // Histograms — bars have class hist-bar-{species} set in initHistograms
  ['setosa', 'versicolor', 'virginica'].forEach(sp => {
    d3.selectAll(`.hist-bar-${sp}`)
      .attr('opacity', activeSpecies.has(sp) ? 0.55 : 0);
  });

  // Correlation scatter (SVG is re-created on each cell click; query live DOM)
  d3.select('#corr-scatter').selectAll('circle')
    .attr('opacity',        d => activeSpecies.has(d.species) ? 0.72 : 0)
    .attr('pointer-events', d => activeSpecies.has(d.species) ? 'all' : 'none');
}

// ── Interactive Scatter Plot ─────────────────────────────────────────────────

function initScatter(data) {
  const colors  = window.IRIS_COLORS;
  const labels  = window.IRIS_FEATURE_LABELS;
  const tooltip = document.getElementById('iris-tooltip');

  const container = document.getElementById('iris-scatter');
  const margin    = { top: 16, right: 20, bottom: 52, left: 52 };
  const totalW    = Math.min(680, container.clientWidth || 680);
  const W = totalW - margin.left - margin.right;
  const H = 360 - margin.top - margin.bottom;

  const svgEl = d3.select('#iris-scatter')
    .append('svg')
    .attr('viewBox', `0 0 ${W + margin.left + margin.right} ${H + margin.top + margin.bottom}`)
    .attr('width', '100%');

  const svg = svgEl.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  const xSc = d3.scaleLinear().range([0, W]);
  const ySc = d3.scaleLinear().range([H, 0]);

  const xGridG = svg.append('g').attr('transform', `translate(0,${H})`);
  const yGridG = svg.append('g');
  const xAxisG = svg.append('g').attr('transform', `translate(0,${H})`);
  const yAxisG = svg.append('g');

  const xLabelEl = svg.append('text')
    .attr('x', W / 2).attr('y', H + 46)
    .attr('text-anchor', 'middle').attr('fill', '#64748B').attr('font-size', '12px');
  const yLabelEl = svg.append('text')
    .attr('transform', 'rotate(-90)').attr('x', -H / 2).attr('y', -42)
    .attr('text-anchor', 'middle').attr('fill', '#64748B').attr('font-size', '12px');

  svg.selectAll('circle')
    .data(data)
    .enter().append('circle')
    .attr('r', 5)
    .attr('fill', d => colors[d.species])
    .attr('stroke', 'white')
    .attr('stroke-width', 1)
    .attr('opacity', 0.82)
    .on('mouseover', function (event, d) {
      if (!activeSpecies.has(d.species)) return;
      d3.select(this).attr('r', 8).attr('stroke-width', 2).raise();
      document.getElementById('tt-species').textContent = d.species;
      document.getElementById('tt-species').style.color = colors[d.species];
      document.getElementById('tt-sl').textContent = `Sepal L: ${d.sepal_length} cm`;
      document.getElementById('tt-sw').textContent = `Sepal W: ${d.sepal_width} cm`;
      document.getElementById('tt-pl').textContent = `Petal L: ${d.petal_length} cm`;
      document.getElementById('tt-pw').textContent = `Petal W: ${d.petal_width} cm`;
      tooltip.style.display = 'block';
    })
    .on('mousemove', function (event) {
      tooltip.style.left = (event.clientX + 14) + 'px';
      tooltip.style.top  = (event.clientY - 10) + 'px';
    })
    .on('mouseout', function () {
      d3.select(this).attr('r', 5).attr('stroke-width', 1);
      tooltip.style.display = 'none';
    });

  function update(xF, yF) {
    const pad    = 0.12;
    const xExt   = d3.extent(data, d => d[xF]);
    const yExt   = d3.extent(data, d => d[yF]);
    const xRange = xExt[1] - xExt[0];
    const yRange = yExt[1] - yExt[0];

    xSc.domain([xExt[0] - xRange * pad, xExt[1] + xRange * pad]);
    ySc.domain([yExt[0] - yRange * pad, yExt[1] + yRange * pad]);

    xGridG.call(d3.axisBottom(xSc).ticks(6).tickSize(-H).tickFormat(''))
      .call(g => { g.select('.domain').remove(); g.selectAll('.tick line').attr('stroke', '#E2E8F0'); });
    yGridG.call(d3.axisLeft(ySc).ticks(6).tickSize(-W).tickFormat(''))
      .call(g => { g.select('.domain').remove(); g.selectAll('.tick line').attr('stroke', '#E2E8F0'); });

    xAxisG.call(d3.axisBottom(xSc).ticks(6))
      .call(g => { g.select('.domain').attr('stroke', '#CBD5E1'); g.selectAll('.tick text').attr('fill', '#64748B').attr('font-size', '11px'); });
    yAxisG.call(d3.axisLeft(ySc).ticks(6))
      .call(g => { g.select('.domain').attr('stroke', '#CBD5E1'); g.selectAll('.tick text').attr('fill', '#64748B').attr('font-size', '11px'); });

    xLabelEl.text(labels[xF]);
    yLabelEl.text(labels[yF]);

    svg.selectAll('circle').transition().duration(400)
      .attr('cx', d => xSc(d[xF]))
      .attr('cy', d => ySc(d[yF]));
  }

  document.getElementById('x-select').addEventListener('change', function () {
    update(this.value, document.getElementById('y-select').value);
  });
  document.getElementById('y-select').addEventListener('change', function () {
    update(document.getElementById('x-select').value, this.value);
  });

  update('petal_width', 'petal_length');
}

// ── Feature Distribution Histograms ─────────────────────────────────────────

function initHistograms(data) {
  const features = window.IRIS_FEATURES;
  const colors   = window.IRIS_COLORS;
  const species  = window.IRIS_SPECIES;

  features.forEach(feature => {
    const container = document.getElementById(`hist-${feature}`);

    const margin = { top: 8, right: 10, bottom: 28, left: 28 };
    const W = Math.min(320, (container.clientWidth || 320)) - margin.left - margin.right;
    const H = 120 - margin.top - margin.bottom;

    const vals = data.map(d => d[feature]);
    const xSc  = d3.scaleLinear()
      .domain([d3.min(vals) - 0.15, d3.max(vals) + 0.15])
      .range([0, W])
      .nice();

    const binner = d3.bin()
      .domain(xSc.domain())
      .thresholds(xSc.ticks(15))
      .value(d => d[feature]);

    let maxCount = 0;
    species.forEach(sp => {
      binner(data.filter(d => d.species === sp)).forEach(b => {
        if (b.length > maxCount) maxCount = b.length;
      });
    });

    const ySc = d3.scaleLinear().domain([0, maxCount]).range([H, 0]);

    const svg = d3.select(container)
      .append('svg')
      .attr('viewBox', `0 0 ${W + margin.left + margin.right} ${H + margin.top + margin.bottom}`)
      .attr('width', '100%')
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // Back-to-front draw order; class hist-bar-{sp} is the filter hook
    ['virginica', 'versicolor', 'setosa'].forEach(sp => {
      const bins = binner(data.filter(d => d.species === sp));
      svg.selectAll(null)
        .data(bins)
        .enter().append('rect')
        .attr('class', `hist-bar hist-bar-${sp}`)
        .attr('x',      b => xSc(b.x0) + 0.5)
        .attr('width',  b => Math.max(0, xSc(b.x1) - xSc(b.x0) - 1))
        .attr('y',      b => ySc(b.length))
        .attr('height', b => Math.max(0, H - ySc(b.length)))
        .attr('fill', colors[sp])
        .attr('opacity', 0.55);
    });

    svg.append('g').attr('transform', `translate(0,${H})`)
      .call(d3.axisBottom(xSc).ticks(5))
      .call(g => {
        g.select('.domain').attr('stroke', '#CBD5E1');
        g.selectAll('.tick text').attr('fill', '#64748B').attr('font-size', '10px');
        g.selectAll('.tick line').attr('stroke', '#CBD5E1');
      });
  });
}

// ── Summary Statistics Table ─────────────────────────────────────────────────

function renderStatsTable(data) {
  const features = window.IRIS_FEATURES;
  const labels   = window.IRIS_FEATURE_LABELS;

  const spConfig = [
    { key: 'setosa',     label: 'Setosa',     cls: 'stats-sp-setosa'     },
    { key: 'versicolor', label: 'Versicolor', cls: 'stats-sp-versicolor' },
    { key: 'virginica',  label: 'Virginica',  cls: 'stats-sp-virginica'  },
  ];

  let html = '<div class="stats-cards">';

  spConfig.forEach(({ key, label, cls }) => {
    const spData = data.filter(d => d.species === key);
    html += `
    <div class="stats-sp-card">
      <div class="stats-sp-header ${cls}">
        <span>${label}</span>
        <span class="stats-sp-count">${spData.length} samples</span>
      </div>
      <table class="stats-inner-table">
        <thead>
          <tr>
            <th>Feature</th>
            <th title="Average value">Mean</th>
            <th title="Standard deviation">Std</th>
            <th>Min</th>
            <th>Max</th>
          </tr>
        </thead>
        <tbody>`;

    features.forEach(f => {
      const vals = spData.map(d => d[f]);
      html += `
          <tr>
            <td class="feat-name">${labels[f]}</td>
            <td>${d3.mean(vals).toFixed(2)}</td>
            <td class="td-muted">${d3.deviation(vals).toFixed(2)}</td>
            <td class="td-muted">${d3.min(vals).toFixed(1)}</td>
            <td class="td-muted">${d3.max(vals).toFixed(1)}</td>
          </tr>`;
    });

    html += `
        </tbody>
      </table>
    </div>`;
  });

  html += '</div>';
  document.getElementById('stats-table').innerHTML = html;
}

// ── Feature Correlation Heatmap ──────────────────────────────────────────────

function pearsonR(xs, ys) {
  const xm = d3.mean(xs), ym = d3.mean(ys);
  const num = d3.sum(xs.map((x, i) => (x - xm) * (ys[i] - ym)));
  const den = Math.sqrt(
    d3.sum(xs.map(x => (x - xm) ** 2)) *
    d3.sum(ys.map(y => (y - ym) ** 2))
  );
  return den === 0 ? 0 : num / den;
}

function interpretR(r) {
  const abs  = Math.abs(r);
  const sign = r >= 0 ? 'positive' : 'negative';
  const cls  = abs < 0.2 ? 'neutral' : sign;
  if (abs >= 0.8) return [`Very strong ${sign}`, cls];
  if (abs >= 0.6) return [`Strong ${sign}`, cls];
  if (abs >= 0.4) return [`Moderate ${sign}`, cls];
  if (abs >= 0.2) return [`Weak ${sign}`, cls];
  return ['Negligible', 'neutral'];
}

function initCorrelation(data) {
  const features = window.IRIS_FEATURES;
  const labels   = window.IRIS_FEATURE_LABELS;
  const colors   = window.IRIS_COLORS;

  const shortLabel = {
    sepal_length: 'Sepal L', sepal_width:  'Sepal W',
    petal_length: 'Petal L', petal_width:  'Petal W',
  };

  const matrix = {};
  features.forEach(f1 => {
    matrix[f1] = {};
    features.forEach(f2 => {
      matrix[f1][f2] = f1 === f2
        ? 1
        : pearsonR(data.map(d => d[f1]), data.map(d => d[f2]));
    });
  });

  const colorSc = d3.scaleDiverging()
    .domain([-1, 0, 1])
    .interpolator(t => d3.interpolateRdBu(1 - t));

  const cellSize = 62;
  const mL = 72, mT = 70, mR = 10, mB = 10;
  const svgW = mL + cellSize * 4 + mR;
  const svgH = mT + cellSize * 4 + mB;

  const svg = d3.select('#corr-heatmap').append('svg')
    .attr('viewBox', `0 0 ${svgW} ${svgH}`)
    .attr('width', svgW)
    .style('max-width', '100%').style('height', 'auto');

  const g = svg.append('g').attr('transform', `translate(${mL},${mT})`);

  features.forEach((f, j) => {
    g.append('text')
      .attr('x', j * cellSize + cellSize / 2).attr('y', -12)
      .attr('text-anchor', 'start')
      .attr('transform', `rotate(-45,${j * cellSize + cellSize / 2},-12)`)
      .style('font-size', '11px').style('font-weight', '600').style('fill', '#475569')
      .text(shortLabel[f]);
  });
  features.forEach((f, i) => {
    g.append('text')
      .attr('x', -8).attr('y', i * cellSize + cellSize / 2)
      .attr('text-anchor', 'end').attr('dominant-baseline', 'middle')
      .style('font-size', '11px').style('font-weight', '600').style('fill', '#475569')
      .text(shortLabel[f]);
  });

  let selectedNode = null;

  features.forEach((f1, i) => {
    features.forEach((f2, j) => {
      const r      = matrix[f1][f2];
      const isDiag = f1 === f2;

      const cellG = g.append('g')
        .attr('class', `corr-cell cell-${f1}-${f2}`)
        .attr('transform', `translate(${j * cellSize},${i * cellSize})`);

      cellG.append('rect')
        .attr('class', 'corr-bg')
        .attr('x', 1).attr('y', 1)
        .attr('width', cellSize - 2).attr('height', cellSize - 2)
        .attr('rx', 5)
        .attr('fill', isDiag ? '#EEF2FF' : colorSc(r));

      cellG.append('text')
        .attr('x', cellSize / 2).attr('y', cellSize / 2)
        .attr('text-anchor', 'middle').attr('dominant-baseline', 'middle')
        .style('font-size', isDiag ? '10px' : '12.5px').style('font-weight', '700')
        .style('fill', isDiag ? '#94A3B8' : (Math.abs(r) > 0.5 ? 'white' : '#1E293B'))
        .style('pointer-events', 'none')
        .text(isDiag ? '—' : r.toFixed(2));

      if (!isDiag) {
        cellG.style('cursor', 'pointer')
          .on('mouseover', function () {
            d3.select(this).select('.corr-bg').attr('stroke', '#0F172A').attr('stroke-width', 2);
          })
          .on('mouseout', function () {
            d3.select(this).select('.corr-bg').attr('stroke', null);
          })
          .on('click', function () {
            if (selectedNode) d3.select(selectedNode).select('.corr-ring').remove();
            cellG.append('rect')
              .attr('class', 'corr-ring')
              .attr('x', 1).attr('y', 1)
              .attr('width', cellSize - 2).attr('height', cellSize - 2)
              .attr('rx', 5).attr('fill', 'none')
              .attr('stroke', '#0F172A').attr('stroke-width', 2.5)
              .style('pointer-events', 'none');
            selectedNode = this;
            updateCorrDetail(f1, f2, r, data, labels, colors);
          });
      }
    });
  });

  const initF1 = 'petal_length', initF2 = 'petal_width';
  const initCellG = g.select(`.cell-${initF1}-${initF2}`);
  initCellG.append('rect')
    .attr('class', 'corr-ring')
    .attr('x', 1).attr('y', 1)
    .attr('width', cellSize - 2).attr('height', cellSize - 2)
    .attr('rx', 5).attr('fill', 'none')
    .attr('stroke', '#0F172A').attr('stroke-width', 2.5)
    .style('pointer-events', 'none');
  selectedNode = initCellG.node();
  updateCorrDetail(initF1, initF2, matrix[initF1][initF2], data, labels, colors);
}

function updateCorrDetail(f1, f2, r, data, labels, colors) {
  document.getElementById('corr-pair-title').textContent =
    `${labels[f1]} × ${labels[f2]}`;

  const abs    = Math.abs(r);
  const rNumEl = document.getElementById('corr-r-num');
  rNumEl.textContent = r.toFixed(3);
  rNumEl.style.color =
    abs < 0.2  ? '#64748B' :
    r > 0      ? (abs >= 0.6 ? '#059669' : '#0D9488') :
                 (abs >= 0.6 ? '#DC2626' : '#EA580C');

  const [txt, cls] = interpretR(r);
  const badge = document.getElementById('corr-interp-badge');
  badge.textContent = txt;
  badge.className   = `corr-interp-badge corr-interp-${cls}`;

  const r2 = r * r;
  document.getElementById('corr-r2-text').innerHTML =
    `R² = <strong>${r2.toFixed(3)}</strong> &nbsp;·&nbsp; ` +
    `These two features share <strong>${(r2 * 100).toFixed(1)}%</strong> of their variance.`;

  drawCorrScatter(data, f1, f2, r, labels, colors);
}

function drawCorrScatter(data, xField, yField, r, labels, colors) {
  const container = document.getElementById('corr-scatter');
  container.innerHTML = '';

  const W      = Math.min(container.clientWidth || 360, 420);
  const H      = 240;
  const margin = { top: 18, right: 16, bottom: 44, left: 48 };
  const iw     = W - margin.left - margin.right;
  const ih     = H - margin.top - margin.bottom;

  const svg = d3.select(container).append('svg')
    .attr('viewBox', `0 0 ${W} ${H}`)
    .attr('width', '100%').style('height', 'auto');

  const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  const xs   = data.map(d => d[xField]);
  const ys   = data.map(d => d[yField]);
  const xExt = d3.extent(xs), yExt = d3.extent(ys);
  const xPad = (xExt[1] - xExt[0]) * 0.08;
  const yPad = (yExt[1] - yExt[0]) * 0.08;

  const xSc = d3.scaleLinear().domain([xExt[0] - xPad, xExt[1] + xPad]).range([0, iw]);
  const ySc = d3.scaleLinear().domain([yExt[0] - yPad, yExt[1] + yPad]).range([ih, 0]);

  g.append('rect').attr('width', iw).attr('height', ih).attr('fill', '#F8FAFF').attr('rx', 5);

  g.append('g').attr('transform', `translate(0,${ih})`)
    .call(d3.axisBottom(xSc).ticks(5).tickSize(-ih).tickFormat(''))
    .call(el => { el.select('.domain').remove(); el.selectAll('.tick line').attr('stroke', '#E2E8F0'); });
  g.append('g')
    .call(d3.axisLeft(ySc).ticks(5).tickSize(-iw).tickFormat(''))
    .call(el => { el.select('.domain').remove(); el.selectAll('.tick line').attr('stroke', '#E2E8F0'); });

  // Trend line over all 150 points (domain reference stays fixed)
  const xm = d3.mean(xs), ym = d3.mean(ys);
  const slope = d3.sum(xs.map((x, k) => (x - xm) * (ys[k] - ym))) /
                d3.sum(xs.map(x => (x - xm) ** 2));
  const ic = ym - slope * xm;
  const [x0, x1] = xSc.domain();
  g.append('line')
    .attr('x1', xSc(x0)).attr('y1', ySc(slope * x0 + ic))
    .attr('x2', xSc(x1)).attr('y2', ySc(slope * x1 + ic))
    .attr('stroke', '#374151').attr('stroke-width', 2).attr('stroke-dasharray', '6,3');

  // Dots — respect the active filter immediately on draw
  g.selectAll('circle').data(data).join('circle')
    .attr('r', 3.5)
    .attr('cx', d => xSc(d[xField]))
    .attr('cy', d => ySc(d[yField]))
    .attr('fill', d => colors[d.species])
    .attr('opacity', d => activeSpecies.has(d.species) ? 0.72 : 0)
    .attr('pointer-events', d => activeSpecies.has(d.species) ? 'all' : 'none')
    .attr('stroke', 'white').attr('stroke-width', 0.5);

  g.append('text')
    .attr('x', iw - 4).attr('y', 14).attr('text-anchor', 'end')
    .style('font-size', '11px').style('font-weight', '700').style('fill', '#374151')
    .text(`r = ${r.toFixed(3)}`);

  g.append('g').attr('transform', `translate(0,${ih})`)
    .call(d3.axisBottom(xSc).ticks(5).tickSizeOuter(0))
    .call(el => { el.select('.domain').attr('stroke', '#CBD5E1'); el.selectAll('text').style('font-size', '10px').style('fill', '#64748B'); });
  g.append('g')
    .call(d3.axisLeft(ySc).ticks(5).tickSizeOuter(0))
    .call(el => { el.select('.domain').attr('stroke', '#CBD5E1'); el.selectAll('text').style('font-size', '10px').style('fill', '#64748B'); });

  g.append('text')
    .attr('x', iw / 2).attr('y', ih + 38).attr('text-anchor', 'middle')
    .style('font-size', '10px').style('fill', '#64748B').text(labels[xField]);
  g.append('text')
    .attr('transform', `translate(-40,${ih / 2}) rotate(-90)`).attr('text-anchor', 'middle')
    .style('font-size', '10px').style('fill', '#64748B').text(labels[yField]);
}
