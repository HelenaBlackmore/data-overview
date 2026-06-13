// ── Gaussian helpers (toy ROC/PR) ────────────────────────────────────────────

function erf(z) {
  const sign = z >= 0 ? 1 : -1;
  z = Math.abs(z);
  const t = 1 / (1 + 0.3275911 * z);
  const p = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  return sign * (1 - p * Math.exp(-z * z));
}
function normalCDF(x, mu, sigma) { return 0.5 * (1 + erf((x - mu) / (sigma * Math.SQRT2))); }

// Positives ~ N(0.65, 0.20), negatives ~ N(0.35, 0.20)
function getPoint(t, ratio) {
  const tpr = 1 - normalCDF(t, 0.65, 0.20);
  const fpr = 1 - normalCDF(t, 0.35, 0.20);
  return { tpr, fpr, precision: tpr / (tpr + ratio * fpr + 1e-10), recall: tpr, threshold: t };
}
function generateCurve(ratio, n = 300) {
  return Array.from({ length: n + 1 }, (_, i) => getPoint(i / n, ratio));
}
function computeAUC_sorted(pts) {
  const s = [...pts].sort((a, b) => a.fpr - b.fpr);
  return d3.sum(s.slice(1).map((p, i) => (p.fpr - s[i].fpr) * (p.tpr + s[i].tpr) / 2));
}

// ── Confusion matrix (toy) ───────────────────────────────────────────────────

let cm = { tp: 45, fp: 10, fn: 15, tn: 130 };

function adjustCM(key, delta) {
  cm[key] = Math.max(0, Math.min(300, cm[key] + delta));
  document.getElementById(`cm-${key}`).textContent = cm[key];
  updateCMMetrics();
}
window.adjustCM = adjustCM;

function loadPreset(name) {
  const presets = {
    balanced:   { tp: 45, fp: 10, fn: 15, tn: 130 },
    highrecall: { tp: 58, fp: 35, fn:  2, tn: 105 },
    imbalanced: { tp:  4, fp:  1, fn: 16, tn: 179 },
  };
  cm = { ...presets[name] };
  ['tp','fp','fn','tn'].forEach(k => document.getElementById(`cm-${k}`).textContent = cm[k]);
  document.getElementById('cm-warning').style.display = name === 'imbalanced' ? 'block' : 'none';
  updateCMMetrics();
}
window.loadPreset = loadPreset;

function updateCMMetrics() {
  const { tp, fp, fn, tn } = cm;
  const total     = tp + fp + fn + tn;
  const accuracy  = total > 0 ? (tp + tn) / total : 0;
  const precision = (tp + fp) > 0 ? tp / (tp + fp) : null;
  const recall    = (tp + fn) > 0 ? tp / (tp + fn) : 0;
  const f1        = (precision !== null && precision + recall > 0)
                    ? 2 * precision * recall / (precision + recall) : null;

  document.getElementById('m-accuracy').textContent  = (accuracy  * 100).toFixed(1) + '%';
  document.getElementById('m-precision').textContent = precision !== null ? (precision*100).toFixed(1)+'%' : '—';
  document.getElementById('m-recall').textContent    = (recall    * 100).toFixed(1) + '%';
  document.getElementById('m-f1').textContent        = f1 !== null ? f1.toFixed(3) : '—';
}

// ── Toy ROC Curve ────────────────────────────────────────────────────────────

function initROCCurve() {
  const curve = generateCurve(1);
  document.getElementById('roc-auc').textContent = computeAUC_sorted(curve).toFixed(3);

  const container = document.getElementById('roc-plot');
  const margin = { top: 16, right: 20, bottom: 48, left: 52 };
  const W = Math.min(520, container.clientWidth || 520) - margin.left - margin.right;
  const H = 300 - margin.top - margin.bottom;

  const svg = d3.select('#roc-plot').append('svg')
    .attr('viewBox', `0 0 ${W+margin.left+margin.right} ${H+margin.top+margin.bottom}`)
    .attr('width','100%')
    .append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  const xSc = d3.scaleLinear().domain([0,1]).range([0,W]);
  const ySc = d3.scaleLinear().domain([0,1]).range([H,0]);

  [['Bottom',xSc,W,H,true],['Left',ySc,H,0,false]].forEach(([side,sc,size,offset,isX]) => {
    const ax = isX ? d3.axisBottom(sc).ticks(5) : d3.axisLeft(sc).ticks(5);
    svg.append('g').attr('transform', isX ? `translate(0,${H})` : '').call(ax.tickSize(isX ? -H : -W).tickFormat('')).call(g => { g.select('.domain').remove(); g.selectAll('.tick line').attr('stroke','#E2E8F0'); });
  });
  svg.append('g').attr('transform',`translate(0,${H})`).call(d3.axisBottom(xSc).ticks(5).tickFormat(d3.format('.0%'))).call(g => { g.select('.domain').attr('stroke','#CBD5E1'); g.selectAll('.tick text').attr('fill','#64748B').attr('font-size','11px'); });
  svg.append('g').call(d3.axisLeft(ySc).ticks(5).tickFormat(d3.format('.0%'))).call(g => { g.select('.domain').attr('stroke','#CBD5E1'); g.selectAll('.tick text').attr('fill','#64748B').attr('font-size','11px'); });
  svg.append('text').attr('x',W/2).attr('y',H+40).attr('text-anchor','middle').attr('fill','#64748B').attr('font-size','12px').text('False Positive Rate (FPR)');
  svg.append('text').attr('transform','rotate(-90)').attr('x',-H/2).attr('y',-42).attr('text-anchor','middle').attr('fill','#64748B').attr('font-size','12px').text('True Positive Rate (TPR)');

  svg.append('line').attr('x1',xSc(0)).attr('y1',ySc(0)).attr('x2',xSc(1)).attr('y2',ySc(1)).attr('stroke','#CBD5E1').attr('stroke-width',1.5).attr('stroke-dasharray','5,4');
  svg.append('text').attr('x',xSc(.75)).attr('y',ySc(.65)).attr('fill','#94A3B8').attr('font-size','10px').text('Random');

  const sorted = [...curve].sort((a,b) => a.fpr - b.fpr);
  svg.append('path').datum(sorted).attr('fill','#4F46E5').attr('opacity',.1).attr('d', d3.area().x(d => xSc(d.fpr)).y0(ySc(0)).y1(d => ySc(d.tpr)).curve(d3.curveMonotoneX));
  svg.append('path').datum(sorted).attr('fill','none').attr('stroke','#4F46E5').attr('stroke-width',2.5).attr('d', d3.line().x(d => xSc(d.fpr)).y(d => ySc(d.tpr)).curve(d3.curveMonotoneX));

  const dot   = svg.append('circle').attr('r',8).attr('fill','#4F46E5').attr('stroke','white').attr('stroke-width',2.5);
  const dlabel = svg.append('text').attr('font-size','11px').attr('fill','#3730A3').attr('font-weight','600');

  function update(t) {
    const pt = getPoint(t, 1);
    dot.attr('cx',xSc(pt.fpr)).attr('cy',ySc(pt.tpr));
    dlabel.attr('x',xSc(pt.fpr)+10).attr('y',ySc(pt.tpr)-6).text(`t=${t.toFixed(2)}`);
    document.getElementById('ti-tpr').textContent = (pt.tpr*100).toFixed(1)+'%';
    document.getElementById('ti-fpr').textContent = (pt.fpr*100).toFixed(1)+'%';
    document.getElementById('ti-t').textContent   = t.toFixed(2);
    document.getElementById('threshold-val-roc').textContent = t.toFixed(2);
  }

  const slider = document.getElementById('threshold-slider');
  slider.addEventListener('input', function () { const t = +this.value; update(t); updatePR(t); });
  update(0.5);
}

// ── Toy PR Curve ─────────────────────────────────────────────────────────────

let prMode = 'balanced';
let prSvg  = null;

function setPRMode(mode) {
  prMode = mode;
  document.getElementById('pr-balanced-btn').classList.toggle('active', mode === 'balanced');
  document.getElementById('pr-imbal-btn').classList.toggle('active', mode === 'imbalanced');
  document.getElementById('pr-imbal-warning').style.display = mode === 'imbalanced' ? 'block' : 'none';
  document.getElementById('pr-ratio-val').textContent = mode === 'imbalanced' ? '1 : 19' : '1 : 1';

  const ratio = mode === 'imbalanced' ? 19 : 1;
  if (prSvg) {
    const newCurve = generateCurve(ratio);
    const sorted   = [...newCurve].sort((a,b) => a.recall - b.recall);
    prSvg.linePath.datum(sorted).attr('d', prSvg.lineGen);
    prSvg.areaPath.datum(sorted).attr('d', prSvg.areaGen);
  }
  updatePR(+document.getElementById('threshold-slider').value);
}
window.setPRMode = setPRMode;

function initPRCurve() {
  const container = document.getElementById('pr-plot');
  const margin = { top: 16, right: 20, bottom: 48, left: 52 };
  const W = Math.min(520, container.clientWidth || 520) - margin.left - margin.right;
  const H = 300 - margin.top - margin.bottom;

  const svg = d3.select('#pr-plot').append('svg')
    .attr('viewBox', `0 0 ${W+margin.left+margin.right} ${H+margin.top+margin.bottom}`)
    .attr('width','100%')
    .append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  const xSc = d3.scaleLinear().domain([0,1]).range([0,W]);
  const ySc = d3.scaleLinear().domain([0,1]).range([H,0]);

  svg.append('g').attr('transform',`translate(0,${H})`).call(d3.axisBottom(xSc).ticks(5).tickSize(-H).tickFormat('')).call(g => { g.select('.domain').remove(); g.selectAll('.tick line').attr('stroke','#E2E8F0'); });
  svg.append('g').call(d3.axisLeft(ySc).ticks(5).tickSize(-W).tickFormat('')).call(g => { g.select('.domain').remove(); g.selectAll('.tick line').attr('stroke','#E2E8F0'); });
  svg.append('g').attr('transform',`translate(0,${H})`).call(d3.axisBottom(xSc).ticks(5).tickFormat(d3.format('.0%'))).call(g => { g.select('.domain').attr('stroke','#CBD5E1'); g.selectAll('.tick text').attr('fill','#64748B').attr('font-size','11px'); });
  svg.append('g').call(d3.axisLeft(ySc).ticks(5).tickFormat(d3.format('.0%'))).call(g => { g.select('.domain').attr('stroke','#CBD5E1'); g.selectAll('.tick text').attr('fill','#64748B').attr('font-size','11px'); });
  svg.append('text').attr('x',W/2).attr('y',H+40).attr('text-anchor','middle').attr('fill','#64748B').attr('font-size','12px').text('Recall');
  svg.append('text').attr('transform','rotate(-90)').attr('x',-H/2).attr('y',-42).attr('text-anchor','middle').attr('fill','#64748B').attr('font-size','12px').text('Precision');

  svg.append('line').attr('x1',xSc(0)).attr('y1',ySc(0.5)).attr('x2',xSc(1)).attr('y2',ySc(0.5)).attr('stroke','#CBD5E1').attr('stroke-width',1.5).attr('stroke-dasharray','5,4');
  svg.append('text').attr('x',xSc(.05)).attr('y',ySc(0.5)-5).attr('fill','#94A3B8').attr('font-size','10px').text('Random baseline');

  const balCurve = generateCurve(1);
  const sorted   = [...balCurve].sort((a,b) => a.recall - b.recall);

  const areaGen = d3.area().x(d => xSc(d.recall)).y0(ySc(0)).y1(d => ySc(d.precision)).curve(d3.curveMonotoneX);
  const lineGen = d3.line().x(d => xSc(d.recall)).y(d => ySc(d.precision)).curve(d3.curveMonotoneX);

  const areaPath = svg.append('path').datum(sorted).attr('d',areaGen).attr('fill','#DB2777').attr('opacity',.12);
  const linePath = svg.append('path').datum(sorted).attr('d',lineGen).attr('fill','none').attr('stroke','#DB2777').attr('stroke-width',2.5);
  const dot      = svg.append('circle').attr('r',8).attr('fill','#DB2777').attr('stroke','white').attr('stroke-width',2.5);

  prSvg = { linePath, areaPath, lineGen, areaGen, dot, xSc, ySc };
  updatePR(0.5);
}

function updatePR(t) {
  const ratio = prMode === 'imbalanced' ? 19 : 1;
  const pt = getPoint(t, ratio);
  document.getElementById('pr-precision').textContent     = (pt.precision*100).toFixed(1)+'%';
  document.getElementById('pr-recall').textContent        = (pt.recall*100).toFixed(1)+'%';
  document.getElementById('pr-threshold-val').textContent = t.toFixed(2);
  if (prSvg) {
    prSvg.dot.attr('cx', prSvg.xSc(pt.recall)).attr('cy', prSvg.ySc(pt.precision));
  }
}
window.updatePR = updatePR;

// ── Iris Classification ──────────────────────────────────────────────────────

let irisRocDot    = null; // ref to the moving dot on the iris ROC chart
let irisRocPoints = [];   // pre-computed ROC data from real iris data
let irisHistLine  = null; // threshold vertical line in histogram

function initIrisClassification() {
  if (!window.IRIS_VIRGINICA) return;

  const pos = window.IRIS_VIRGINICA;   // positive class
  const neg = window.IRIS_VERSICOLOR;  // negative class

  // ── Compute ROC curve from real data ──────────────────────────────────────
  // Unique petal_length thresholds
  const allLengths = [...new Set([...pos, ...neg].map(d => d.petal_length))].sort((a,b) => a - b);

  const rocPoints = allLengths.map(t => {
    const tp = pos.filter(d => d.petal_length >= t).length;
    const fp = neg.filter(d => d.petal_length >= t).length;
    const fn = pos.length - tp;
    const tn = neg.length - fp;
    return { threshold: t, tpr: tp/pos.length, fpr: fp/neg.length, tp, fp, fn, tn };
  });
  // Sentinels
  rocPoints.unshift({ threshold: 7.5, tpr: 0, fpr: 0, tp: 0, fp: 0, fn: pos.length, tn: neg.length });
  rocPoints.push({    threshold: 2.5, tpr: 1, fpr: 1, tp: pos.length, fp: neg.length, fn: 0, tn: 0 });

  irisRocPoints = rocPoints;

  const auc = computeAUC_sorted(rocPoints);
  document.getElementById('iris-roc-auc').textContent = auc.toFixed(3);

  // ── Threshold histogram ───────────────────────────────────────────────────
  const container = document.getElementById('iris-hist-plot');
  const margin = { top: 10, right: 20, bottom: 36, left: 36 };
  const W = Math.min(520, container.clientWidth || 520) - margin.left - margin.right;
  const H = 160 - margin.top - margin.bottom;

  const histSvg = d3.select('#iris-hist-plot').append('svg')
    .attr('viewBox', `0 0 ${W+margin.left+margin.right} ${H+margin.top+margin.bottom}`)
    .attr('width','100%')
    .append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  const xSc = d3.scaleLinear().domain([2.8, 7.1]).range([0, W]);
  const binner = d3.bin().domain(xSc.domain()).thresholds(xSc.ticks(17)).value(d => d.petal_length);

  const posBins = binner(pos);
  const negBins = binner(neg);
  const maxCount = Math.max(...posBins.map(b => b.length), ...negBins.map(b => b.length));
  const ySc = d3.scaleLinear().domain([0, maxCount]).range([H, 0]);

  // Draw versicolor bars (neg = orange) first, then virginica (pos = green) on top
  [{ bins: negBins, color: '#F97316' }, { bins: posBins, color: '#10B981' }].forEach(({ bins, color }) => {
    histSvg.selectAll(null).data(bins).enter().append('rect')
      .attr('x', b => xSc(b.x0) + 0.5).attr('width', b => Math.max(0, xSc(b.x1) - xSc(b.x0) - 1))
      .attr('y', b => ySc(b.length)).attr('height', b => Math.max(0, H - ySc(b.length)))
      .attr('fill', color).attr('opacity', 0.55);
  });

  // Axis
  histSvg.append('g').attr('transform', `translate(0,${H})`).call(d3.axisBottom(xSc).ticks(8))
    .call(g => { g.select('.domain').attr('stroke','#CBD5E1'); g.selectAll('.tick text').attr('fill','#64748B').attr('font-size','10px'); });
  histSvg.append('text').attr('x',W/2).attr('y',H+30).attr('text-anchor','middle').attr('fill','#64748B').attr('font-size','11px').text('Petal Length (cm)');

  // Labels
  histSvg.append('text').attr('x', xSc(3.3)).attr('y', 14).attr('fill','#C2410C').attr('font-size','10px').attr('font-weight','600').text('Versicolor');
  histSvg.append('text').attr('x', xSc(5.7)).attr('y', 14).attr('fill','#065F46').attr('font-size','10px').attr('font-weight','600').text('Virginica');

  // Background shading for predicted regions (redrawn on slider change)
  const gShading = histSvg.insert('g', ':first-child');

  // Threshold line
  const threshG = histSvg.append('g');
  irisHistLine = threshG.append('line')
    .attr('y1', -6).attr('y2', H + 4)
    .attr('stroke','#4F46E5').attr('stroke-width',2.5);
  threshG.append('text')
    .attr('id','hist-thresh-text')
    .attr('y', -8).attr('font-size','10px').attr('fill','#4F46E5').attr('font-weight','700').attr('text-anchor','middle');

  // Drag on invisible overlay rect
  const dragRect = histSvg.append('rect')
    .attr('x',0).attr('y',-10).attr('width',W).attr('height',H+14)
    .attr('fill','transparent').attr('cursor','ew-resize');

  const irisSlider = document.getElementById('iris-threshold-slider');

  dragRect.call(d3.drag()
    .on('drag', function(event) {
      const t = Math.max(2.9, Math.min(7.0, xSc.invert(Math.max(0, Math.min(W, event.x)))));
      irisSlider.value = t;
      updateIrisThreshold(t, pos, neg, xSc, gShading, W, H);
    })
  );

  irisSlider.addEventListener('input', function () {
    updateIrisThreshold(+this.value, pos, neg, xSc, gShading, W, H);
  });

  // ── Iris ROC chart ────────────────────────────────────────────────────────
  const rocContainer = document.getElementById('iris-roc-plot');
  const rm = { top: 16, right: 20, bottom: 48, left: 52 };
  const RW = Math.min(520, rocContainer.clientWidth || 520) - rm.left - rm.right;
  const RH = 280 - rm.top - rm.bottom;

  const rocSvg = d3.select('#iris-roc-plot').append('svg')
    .attr('viewBox', `0 0 ${RW+rm.left+rm.right} ${RH+rm.top+rm.bottom}`)
    .attr('width','100%')
    .append('g').attr('transform', `translate(${rm.left},${rm.top})`);

  const rxSc = d3.scaleLinear().domain([0,1]).range([0,RW]);
  const rySc = d3.scaleLinear().domain([0,1]).range([RH,0]);

  rocSvg.append('g').attr('transform',`translate(0,${RH})`).call(d3.axisBottom(rxSc).ticks(5).tickSize(-RH).tickFormat('')).call(g=>{g.select('.domain').remove();g.selectAll('.tick line').attr('stroke','#E2E8F0');});
  rocSvg.append('g').call(d3.axisLeft(rySc).ticks(5).tickSize(-RW).tickFormat('')).call(g=>{g.select('.domain').remove();g.selectAll('.tick line').attr('stroke','#E2E8F0');});
  rocSvg.append('g').attr('transform',`translate(0,${RH})`).call(d3.axisBottom(rxSc).ticks(5).tickFormat(d3.format('.0%'))).call(g=>{g.select('.domain').attr('stroke','#CBD5E1');g.selectAll('.tick text').attr('fill','#64748B').attr('font-size','11px');});
  rocSvg.append('g').call(d3.axisLeft(rySc).ticks(5).tickFormat(d3.format('.0%'))).call(g=>{g.select('.domain').attr('stroke','#CBD5E1');g.selectAll('.tick text').attr('fill','#64748B').attr('font-size','11px');});
  rocSvg.append('text').attr('x',RW/2).attr('y',RH+40).attr('text-anchor','middle').attr('fill','#64748B').attr('font-size','12px').text('False Positive Rate (FPR)');
  rocSvg.append('text').attr('transform','rotate(-90)').attr('x',-RH/2).attr('y',-42).attr('text-anchor','middle').attr('fill','#64748B').attr('font-size','12px').text('True Positive Rate (TPR)');

  rocSvg.append('line').attr('x1',rxSc(0)).attr('y1',rySc(0)).attr('x2',rxSc(1)).attr('y2',rySc(1)).attr('stroke','#CBD5E1').attr('stroke-width',1.5).attr('stroke-dasharray','5,4');
  rocSvg.append('text').attr('x',rxSc(.75)).attr('y',rySc(.65)).attr('fill','#94A3B8').attr('font-size','10px').text('Random');

  // ROC curve (use curveLinear for real step data)
  const sortedByFPR = [...rocPoints].sort((a,b) => a.fpr - b.fpr);
  rocSvg.append('path').datum(sortedByFPR).attr('fill','#10B981').attr('opacity',.1).attr('d', d3.area().x(d=>rxSc(d.fpr)).y0(rySc(0)).y1(d=>rySc(d.tpr)).curve(d3.curveLinear));
  rocSvg.append('path').datum(sortedByFPR).attr('fill','none').attr('stroke','#10B981').attr('stroke-width',2.5).attr('d', d3.line().x(d=>rxSc(d.fpr)).y(d=>rySc(d.tpr)).curve(d3.curveLinear));

  irisRocDot = rocSvg.append('circle').attr('r',8).attr('fill','#F97316').attr('stroke','white').attr('stroke-width',2.5);
  rocSvg._rxSc = rxSc;
  rocSvg._rySc = rySc;
  // store refs globally for updateIrisThreshold
  window._irisRocSvgX = rxSc;
  window._irisRocSvgY = rySc;

  // Initial render
  updateIrisThreshold(4.9, pos, neg, xSc, gShading, W, H);
}

function updateIrisThreshold(t, pos, neg, xSc, gShading, W, H) {
  const tp = pos.filter(d => d.petal_length >= t).length;
  const fp = neg.filter(d => d.petal_length >= t).length;
  const fn = pos.length - tp;
  const tn = neg.length - fp;

  document.getElementById('iris-tp').textContent = tp;
  document.getElementById('iris-fp').textContent = fp;
  document.getElementById('iris-fn').textContent = fn;
  document.getElementById('iris-tn').textContent = tn;

  const total     = tp + fp + fn + tn;
  const accuracy  = total > 0 ? (tp + tn) / total : 0;
  const precision = (tp + fp) > 0 ? tp / (tp + fp) : null;
  const recall    = (tp + fn) > 0 ? tp / (tp + fn) : 0;
  const f1        = (precision !== null && precision + recall > 0)
                    ? 2 * precision * recall / (precision + recall) : null;

  document.getElementById('iris-accuracy').textContent  = (accuracy*100).toFixed(1)+'%';
  document.getElementById('iris-precision').textContent = precision !== null ? (precision*100).toFixed(1)+'%' : '—';
  document.getElementById('iris-recall').textContent    = (recall*100).toFixed(1)+'%';
  document.getElementById('iris-f1').textContent        = f1 !== null ? f1.toFixed(3) : '—';
  document.getElementById('iris-thresh-label').textContent = t.toFixed(2) + ' cm';

  // Update threshold line
  if (irisHistLine) {
    const px = xSc(t);
    irisHistLine.attr('x1', px).attr('x2', px);
    d3.select('#hist-thresh-text').attr('x', px).text(t.toFixed(2) + ' cm');
    // Update shading
    gShading.selectAll('*').remove();
    gShading.append('rect').attr('x',0).attr('y',0).attr('width', Math.max(0,px)).attr('height',H).attr('fill','#F97316').attr('opacity',.08);
    gShading.append('rect').attr('x',px).attr('y',0).attr('width', Math.max(0,W-px)).attr('height',H).attr('fill','#10B981').attr('opacity',.08);
  }

  // Update ROC dot (snap to closest real threshold)
  if (irisRocDot && irisRocPoints.length) {
    const closest = irisRocPoints.reduce((a,b) =>
      Math.abs(b.threshold - t) < Math.abs(a.threshold - t) ? b : a
    );
    irisRocDot.attr('cx', window._irisRocSvgX(closest.fpr)).attr('cy', window._irisRocSvgY(closest.tpr));
    document.getElementById('iris-ti-t').textContent   = t.toFixed(2) + ' cm';
    document.getElementById('iris-ti-tpr').textContent = (closest.tpr*100).toFixed(1)+'%';
    document.getElementById('iris-ti-fpr').textContent = (closest.fpr*100).toFixed(1)+'%';
  }
}

// ── Bootstrap ────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  updateCMMetrics();
  initROCCurve();
  initPRCurve();
  initIrisClassification();
});
