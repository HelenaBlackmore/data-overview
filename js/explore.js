document.addEventListener('DOMContentLoaded', () => {
  const data = window.IRIS_DATA;
  initScatter(data);
  initHistograms(data);
  renderStatsTable(data);
});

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

  // Grid groups
  const xGridG = svg.append('g').attr('transform', `translate(0,${H})`);
  const yGridG = svg.append('g');

  // Axis groups
  const xAxisG = svg.append('g').attr('transform', `translate(0,${H})`);
  const yAxisG = svg.append('g');

  // Axis labels (text nodes we'll update)
  const xLabelEl = svg.append('text')
    .attr('x', W / 2).attr('y', H + 46)
    .attr('text-anchor', 'middle').attr('fill', '#64748B').attr('font-size', '12px');
  const yLabelEl = svg.append('text')
    .attr('transform', 'rotate(-90)').attr('x', -H / 2).attr('y', -42)
    .attr('text-anchor', 'middle').attr('fill', '#64748B').attr('font-size', '12px');

  // Dots
  const dots = svg.selectAll('circle')
    .data(data)
    .enter().append('circle')
    .attr('r', 5)
    .attr('fill', d => colors[d.species])
    .attr('stroke', 'white')
    .attr('stroke-width', 1)
    .attr('opacity', 0.82)
    .on('mouseover', function (event, d) {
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
    const pad = 0.12;
    const xExt = d3.extent(data, d => d[xF]);
    const yExt = d3.extent(data, d => d[yF]);
    const xRange = xExt[1] - xExt[0];
    const yRange = yExt[1] - yExt[0];

    xSc.domain([xExt[0] - xRange * pad, xExt[1] + xRange * pad]);
    ySc.domain([yExt[0] - yRange * pad, yExt[1] + yRange * pad]);

    // Grid lines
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

    dots.transition().duration(400)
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
    const containerId = `hist-${feature}`;
    const container   = document.getElementById(containerId);

    const margin = { top: 8, right: 10, bottom: 28, left: 28 };
    const W = Math.min(320, (container.clientWidth || 320)) - margin.left - margin.right;
    const H = 120 - margin.top - margin.bottom;

    const vals = data.map(d => d[feature]);
    const xSc  = d3.scaleLinear()
      .domain([d3.min(vals) - 0.15, d3.max(vals) + 0.15])
      .range([0, W])
      .nice();

    // Use same bins for all species so bars align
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

    // Bars per species (back to front: virginica, versicolor, setosa)
    const drawOrder = ['virginica', 'versicolor', 'setosa'];
    drawOrder.forEach(sp => {
      const bins = binner(data.filter(d => d.species === sp));
      svg.selectAll(`.bar-${sp}`)
        .data(bins)
        .enter().append('rect')
        .attr('class', `bar-${sp}`)
        .attr('x', b => xSc(b.x0) + 0.5)
        .attr('width', b => Math.max(0, xSc(b.x1) - xSc(b.x0) - 1))
        .attr('y', b => ySc(b.length))
        .attr('height', b => Math.max(0, H - ySc(b.length)))
        .attr('fill', colors[sp])
        .attr('opacity', 0.55);
    });

    // X axis (minimal)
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
  const species  = window.IRIS_SPECIES;

  const spClass  = { setosa: 'sp-setosa', versicolor: 'sp-versicolor', virginica: 'sp-virginica' };
  const spLabel  = { setosa: 'Setosa', versicolor: 'Versicolor', virginica: 'Virginica' };

  let html = `<table class="stats-table">
    <thead>
      <tr>
        <th class="feat-hdr" rowspan="2">Feature</th>
        ${species.map(sp => `<th colspan="4" class="${spClass[sp]}">${spLabel[sp]}</th>`).join('')}
      </tr>
      <tr>
        ${species.map(() => '<th>Mean</th><th>Std</th><th>Min</th><th>Max</th>').join('')}
      </tr>
    </thead>
    <tbody>`;

  features.forEach(f => {
    html += `<tr><td class="feat-name">${labels[f]}</td>`;
    species.forEach(sp => {
      const vals = data.filter(d => d.species === sp).map(d => d[f]);
      const mean = d3.mean(vals);
      const std  = d3.deviation(vals);
      const min  = d3.min(vals);
      const max  = d3.max(vals);
      html += `<td>${mean.toFixed(2)}</td><td>${std.toFixed(2)}</td><td>${min.toFixed(1)}</td><td>${max.toFixed(1)}</td>`;
    });
    html += '</tr>';
  });

  html += '</tbody></table>';
  document.getElementById('stats-table').innerHTML = html;
}
