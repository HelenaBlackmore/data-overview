/* ========================================================
   deep-learning.js — Interactive visualizations
   All SVG, no external library dependency.
   ======================================================== */

// ── SEEDED RNG (same pattern as other pages) ──
function mulberry32(seed) {
  return function() {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// ── HIERARCHY DIAGRAM ──
(function initHierarchy() {
  const svg = document.getElementById('hierarchy-svg');
  if (!svg) return;
  const W = svg.clientWidth || 600, H = 220;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

  const circles = [
    { cx: W/2, cy: H/2+10, r: Math.min(W,H)*0.44, color:'#E2E8F0', label:'AI', labelY: H*0.12 },
    { cx: W/2+W*0.04, cy: H/2+H*0.08, r: Math.min(W,H)*0.29, color:'#C7D2FE', label:'Machine Learning', labelY: H*0.32 },
    { cx: W/2+W*0.06, cy: H/2+H*0.16, r: Math.min(W,H)*0.16, color:'#818CF8', label:'Deep Learning', labelY: null },
  ];

  circles.forEach(c => {
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', c.cx); circle.setAttribute('cy', c.cy);
    circle.setAttribute('r', c.r); circle.setAttribute('fill', c.color);
    circle.setAttribute('stroke', '#fff'); circle.setAttribute('stroke-width', '2');
    svg.appendChild(circle);
  });

  const labels = [
    { text:'Artificial Intelligence', x: W/2 - W*0.22, y: H*0.15, color:'#475569', size:'.8rem' },
    { text:'Machine Learning', x: W/2 - W*0.02, y: H*0.37, color:'#3730A3', size:'.78rem' },
    { text:'Deep Learning', x: W/2 + W*0.07, y: H/2+H*0.17, color:'#fff', size:'.75rem' },
  ];

  labels.forEach(l => {
    const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    t.setAttribute('x', l.x); t.setAttribute('y', l.y);
    t.setAttribute('text-anchor', 'middle');
    t.setAttribute('font-family', 'system-ui, sans-serif');
    t.setAttribute('font-size', l.size);
    t.setAttribute('font-weight', '700');
    t.setAttribute('fill', l.color);
    t.textContent = l.text;
    svg.appendChild(t);
  });

  const examples = [
    { text:'rule-based systems, search', x: W/2 - W*0.32, y: H*0.55, color:'#64748B' },
    { text:'linear models, trees, SVM', x: W/2 - W*0.08, y: H*0.62, color:'#4338CA' },
    { text:'CNNs, LLMs,', x: W/2 + W*0.07, y: H/2+H*0.26, color:'#E0E7FF' },
    { text:'Transformers', x: W/2 + W*0.07, y: H/2+H*0.35, color:'#E0E7FF' },
  ];
  examples.forEach(l => {
    const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    t.setAttribute('x', l.x); t.setAttribute('y', l.y);
    t.setAttribute('text-anchor', 'middle');
    t.setAttribute('font-family', 'system-ui, sans-serif');
    t.setAttribute('font-size', '.65rem');
    t.setAttribute('fill', l.color);
    t.setAttribute('font-style', 'italic');
    t.textContent = l.text;
    svg.appendChild(t);
  });
})();

// ── SINGLE NEURON ──
(function initNeuron() {
  const svg = document.getElementById('neuron-svg');
  if (!svg) return;

  function ns(tag) { return document.createElementNS('http://www.w3.org/2000/svg', tag); }

  function redraw() {
    const x1 = +document.getElementById('n-x1').value;
    const x2 = +document.getElementById('n-x2').value;
    const w1 = +document.getElementById('n-w1').value;
    const w2 = +document.getElementById('n-w2').value;
    const b  = +document.getElementById('n-b').value;

    document.getElementById('n-x1-val').textContent = x1.toFixed(1);
    document.getElementById('n-x2-val').textContent = x2.toFixed(1);
    document.getElementById('n-w1-val').textContent = w1.toFixed(1);
    document.getElementById('n-w2-val').textContent = w2.toFixed(1);
    document.getElementById('n-b-val').textContent  = b.toFixed(1);

    const z = w1*x1 + w2*x2 + b;
    const out = Math.max(0, z); // ReLU

    document.getElementById('neuron-calc').innerHTML =
      `z = (${w1.toFixed(1)} × ${x1.toFixed(1)}) + (${w2.toFixed(1)} × ${x2.toFixed(1)}) + ${b.toFixed(1)}<br>` +
      `z = ${z.toFixed(3)}<br>` +
      `ReLU(z) = max(0, ${z.toFixed(3)})`;
    document.getElementById('neuron-output').textContent = out.toFixed(3);

    svg.innerHTML = '';
    const W = svg.clientWidth || 400, H = 280;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

    const inputX = W * 0.18, neuronX = W * 0.5, outputX = W * 0.82;
    const inputYs = [H*0.3, H*0.7];
    const neuronY = H*0.5;
    const neuronR = 36;

    const weightColor = v => v >= 0 ? '#4F46E5' : '#DB2777';
    const inputs = [x1, x2], weights = [w1, w2];

    inputs.forEach((xv, i) => {
      const iy = inputYs[i];
      const line = ns('line');
      line.setAttribute('x1', inputX); line.setAttribute('y1', iy);
      line.setAttribute('x2', neuronX - neuronR); line.setAttribute('y2', neuronY);
      line.setAttribute('stroke', weightColor(weights[i]));
      line.setAttribute('stroke-width', Math.abs(weights[i]) * 3 + 1);
      line.setAttribute('opacity', '.7');
      svg.appendChild(line);

      const wLabel = ns('text');
      const mx = (inputX + neuronX - neuronR) / 2;
      const my = (iy + neuronY) / 2 - 6;
      wLabel.setAttribute('x', mx); wLabel.setAttribute('y', my);
      wLabel.setAttribute('text-anchor', 'middle');
      wLabel.setAttribute('font-size', '.75rem');
      wLabel.setAttribute('font-weight', '700');
      wLabel.setAttribute('fill', weightColor(weights[i]));
      wLabel.setAttribute('font-family', 'system-ui, sans-serif');
      wLabel.textContent = `w${i+1}=${weights[i].toFixed(1)}`;
      svg.appendChild(wLabel);

      const circle = ns('circle');
      circle.setAttribute('cx', inputX); circle.setAttribute('cy', iy); circle.setAttribute('r', 22);
      circle.setAttribute('fill', '#EEF2FF'); circle.setAttribute('stroke', '#4F46E5'); circle.setAttribute('stroke-width', '2');
      svg.appendChild(circle);

      const label = ns('text');
      label.setAttribute('x', inputX); label.setAttribute('y', iy + 4);
      label.setAttribute('text-anchor', 'middle');
      label.setAttribute('font-size', '.75rem'); label.setAttribute('font-weight', '700');
      label.setAttribute('fill', '#4F46E5'); label.setAttribute('font-family', 'system-ui, sans-serif');
      label.textContent = xv.toFixed(1);
      svg.appendChild(label);

      const xLbl = ns('text');
      xLbl.setAttribute('x', inputX); xLbl.setAttribute('y', iy - 27);
      xLbl.setAttribute('text-anchor', 'middle'); xLbl.setAttribute('font-size', '.7rem');
      xLbl.setAttribute('fill', '#64748B'); xLbl.setAttribute('font-family', 'system-ui, sans-serif');
      xLbl.textContent = `x${i+1}`;
      svg.appendChild(xLbl);
    });

    const nc = out > 0 ? '#4F46E5' : '#94A3B8';
    const neuron = ns('circle');
    neuron.setAttribute('cx', neuronX); neuron.setAttribute('cy', neuronY); neuron.setAttribute('r', neuronR);
    neuron.setAttribute('fill', out > 0 ? '#EEF2FF' : '#F8FAFC');
    neuron.setAttribute('stroke', nc); neuron.setAttribute('stroke-width', '3');
    svg.appendChild(neuron);

    const zText = ns('text');
    zText.setAttribute('x', neuronX); zText.setAttribute('y', neuronY - 6);
    zText.setAttribute('text-anchor', 'middle'); zText.setAttribute('font-size', '.68rem');
    zText.setAttribute('fill', '#64748B'); zText.setAttribute('font-family', 'monospace');
    zText.textContent = `z=${z.toFixed(2)}`;
    svg.appendChild(zText);

    const outText = ns('text');
    outText.setAttribute('x', neuronX); outText.setAttribute('y', neuronY + 12);
    outText.setAttribute('text-anchor', 'middle'); outText.setAttribute('font-size', '.85rem');
    outText.setAttribute('font-weight', '800'); outText.setAttribute('fill', nc);
    outText.setAttribute('font-family', 'system-ui, sans-serif');
    outText.textContent = out.toFixed(2);
    svg.appendChild(outText);

    const biasText = ns('text');
    biasText.setAttribute('x', neuronX); biasText.setAttribute('y', neuronY + neuronR + 18);
    biasText.setAttribute('text-anchor', 'middle'); biasText.setAttribute('font-size', '.7rem');
    biasText.setAttribute('fill', '#B45309'); biasText.setAttribute('font-family', 'system-ui, sans-serif');
    biasText.textContent = `bias=${b.toFixed(1)}`;
    svg.appendChild(biasText);

    const line2 = ns('line');
    line2.setAttribute('x1', neuronX + neuronR); line2.setAttribute('y1', neuronY);
    line2.setAttribute('x2', outputX); line2.setAttribute('y2', neuronY);
    line2.setAttribute('stroke', nc); line2.setAttribute('stroke-width', '2.5');
    svg.appendChild(line2);

    const outCircle = ns('circle');
    outCircle.setAttribute('cx', outputX); outCircle.setAttribute('cy', neuronY); outCircle.setAttribute('r', 20);
    outCircle.setAttribute('fill', out > 0 ? '#DCFCE7' : '#F1F5F9');
    outCircle.setAttribute('stroke', out > 0 ? '#059669' : '#94A3B8'); outCircle.setAttribute('stroke-width', '2');
    svg.appendChild(outCircle);

    const outLabel = ns('text');
    outLabel.setAttribute('x', outputX); outLabel.setAttribute('y', neuronY + 5);
    outLabel.setAttribute('text-anchor', 'middle'); outLabel.setAttribute('font-size', '.78rem');
    outLabel.setAttribute('font-weight', '800');
    outLabel.setAttribute('fill', out > 0 ? '#059669' : '#94A3B8');
    outLabel.setAttribute('font-family', 'system-ui, sans-serif');
    outLabel.textContent = out.toFixed(2);
    svg.appendChild(outLabel);

    const outLbl = ns('text');
    outLbl.setAttribute('x', outputX); outLbl.setAttribute('y', neuronY - 26);
    outLbl.setAttribute('text-anchor', 'middle'); outLbl.setAttribute('font-size', '.7rem');
    outLbl.setAttribute('fill', '#64748B'); outLbl.setAttribute('font-family', 'system-ui, sans-serif');
    outLbl.textContent = 'output';
    svg.appendChild(outLbl);
  }

  ['n-x1','n-x2','n-w1','n-w2','n-b'].forEach(id => {
    document.getElementById(id).addEventListener('input', redraw);
  });
  redraw();
})();

// ── ACTIVATION FUNCTIONS ──
(function initActivations() {
  const svg = document.getElementById('activation-svg');
  if (!svg) return;

  const fns = {
    relu:    { fn: x => Math.max(0, x), color:'#4F46E5', label:'ReLU(x) = max(0, x)',
               info:'<strong>ReLU</strong> (Rectified Linear Unit) — the default choice for hidden layers. Passes positive values unchanged and zeros out negatives. Very fast to compute. Can suffer from "dying ReLU" (neurons stuck at 0), solved by Leaky ReLU.' },
    sigmoid: { fn: x => 1/(1+Math.exp(-x)), color:'#DB2777', label:'σ(x) = 1/(1+e⁻ˣ)',
               info:'<strong>Sigmoid</strong> — squashes any input to (0, 1). Useful for binary classification output layers (interpreting as probability). Avoided in hidden layers due to vanishing gradients at the extremes.' },
    tanh:    { fn: x => Math.tanh(x), color:'#059669', label:'tanh(x)',
               info:'<strong>Tanh</strong> — squashes to (−1, 1). Better than sigmoid for hidden layers (zero-centred), but still has vanishing gradient problems for very large or small inputs.' },
    leaky:   { fn: x => x >= 0 ? x : 0.1*x, color:'#B45309', label:'LeakyReLU(x) = x if x≥0 else 0.1x',
               info:'<strong>Leaky ReLU</strong> — like ReLU but with a small negative slope (0.01–0.1), preventing dying neurons. Often a good drop-in improvement over vanilla ReLU when neurons are getting stuck.' },
  };

  let current = 'relu';

  function draw(key) {
    svg.innerHTML = '';
    const W = svg.clientWidth || 480, H = 280;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const M = {t:20, r:20, b:40, l:50};
    const iW = W - M.l - M.r, iH = H - M.t - M.b;
    const xMin = -4, xMax = 4, yMin = -1.2, yMax = 1.2;
    const px = x => M.l + (x - xMin)/(xMax - xMin) * iW;
    const py = y => M.t + (1 - (y - yMin)/(yMax - yMin)) * iH;
    const ns = tag => document.createElementNS('http://www.w3.org/2000/svg', tag);

    const bg = ns('rect');
    bg.setAttribute('x', M.l); bg.setAttribute('y', M.t);
    bg.setAttribute('width', iW); bg.setAttribute('height', iH);
    bg.setAttribute('fill', '#F8FAFC'); bg.setAttribute('rx', '6');
    svg.appendChild(bg);

    // Grid lines
    [-1, 0, 1].forEach(y => {
      const l = ns('line');
      l.setAttribute('x1', M.l); l.setAttribute('x2', M.l+iW);
      l.setAttribute('y1', py(y)); l.setAttribute('y2', py(y));
      l.setAttribute('stroke', y===0 ? '#94A3B8' : '#E2E8F0');
      l.setAttribute('stroke-width', y===0 ? '1.5' : '1');
      l.setAttribute('stroke-dasharray', y===0 ? '0' : '4,3');
      svg.appendChild(l);
    });
    [-3, -2, -1, 0, 1, 2, 3].forEach(x => {
      const l = ns('line');
      l.setAttribute('x1', px(x)); l.setAttribute('x2', px(x));
      l.setAttribute('y1', M.t); l.setAttribute('y2', M.t+iH);
      l.setAttribute('stroke', x===0 ? '#94A3B8' : '#E2E8F0');
      l.setAttribute('stroke-width', x===0 ? '1.5' : '1');
      l.setAttribute('stroke-dasharray', x===0 ? '0' : '4,3');
      svg.appendChild(l);
    });

    // Axis labels
    [-3, -1, 0, 1, 3].forEach(x => {
      const t = ns('text');
      t.setAttribute('x', px(x)); t.setAttribute('y', M.t+iH+16);
      t.setAttribute('text-anchor', 'middle'); t.setAttribute('font-size', '.65rem');
      t.setAttribute('fill', '#64748B'); t.setAttribute('font-family', 'system-ui, sans-serif');
      t.textContent = x;
      svg.appendChild(t);
    });
    [-1, 0, 1].forEach(y => {
      const t = ns('text');
      t.setAttribute('x', M.l-8); t.setAttribute('y', py(y)+4);
      t.setAttribute('text-anchor', 'end'); t.setAttribute('font-size', '.65rem');
      t.setAttribute('fill', '#64748B'); t.setAttribute('font-family', 'system-ui, sans-serif');
      t.textContent = y;
      svg.appendChild(t);
    });

    // Curve
    const cfg = fns[key];
    const N = 200;
    const points = [];
    for (let i = 0; i <= N; i++) {
      const x = xMin + i/N * (xMax - xMin);
      const y = Math.max(yMin, Math.min(yMax, cfg.fn(x)));
      points.push(`${px(x)},${py(y)}`);
    }
    const path = ns('polyline');
    path.setAttribute('points', points.join(' '));
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', cfg.color);
    path.setAttribute('stroke-width', '2.5');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);

    // Label
    const lbl = ns('text');
    lbl.setAttribute('x', M.l + iW/2); lbl.setAttribute('y', M.t + 14);
    lbl.setAttribute('text-anchor', 'middle'); lbl.setAttribute('font-size', '.75rem');
    lbl.setAttribute('font-family', 'monospace'); lbl.setAttribute('fill', cfg.color);
    lbl.setAttribute('font-weight', '700');
    lbl.textContent = cfg.label;
    svg.appendChild(lbl);

    document.getElementById('activation-hint').textContent = '';
    document.getElementById('activation-info').innerHTML = `<div class="explainer" style="font-size:.83rem;">${cfg.info}</div>`;
  }

  const buttons = {relu:'act-relu', sigmoid:'act-sigmoid', tanh:'act-tanh', leaky:'act-leaky'};
  Object.entries(buttons).forEach(([key, id]) => {
    document.getElementById(id).addEventListener('click', function() {
      Object.values(buttons).forEach(bid => document.getElementById(bid).classList.remove('active'));
      this.classList.add('active');
      current = key;
      draw(key);
    });
  });

  draw('relu');
})();

// ── NEURAL NETWORK DIAGRAM + FORWARD PASS ──
(function initNNDiagram() {
  const svg = document.getElementById('nn-svg');
  const runBtn = document.getElementById('nn-run');
  const resetBtn = document.getElementById('nn-reset');
  const badge = document.getElementById('nn-badge');
  const descEl = document.getElementById('nn-desc');
  if (!svg || !runBtn) return;

  const rng = mulberry32(42);
  const ns = tag => document.createElementNS('http://www.w3.org/2000/svg', tag);

  const LAYERS = [3, 4, 4, 2]; // 3 inputs, 2 hidden, 2 outputs
  const LAYER_LABELS = ['Input\nlayer', 'Hidden\nlayer 1', 'Hidden\nlayer 2', 'Output\nlayer'];
  const LAYER_COLORS = ['#4F46E5', '#059669', '#B45309', '#DB2777'];
  const NODE_R = 22;

  // Random weights (seeded, deterministic)
  const weights = [];
  for (let l = 0; l < LAYERS.length - 1; l++) {
    const w = [];
    for (let i = 0; i < LAYERS[l]; i++) {
      const row = [];
      for (let j = 0; j < LAYERS[l+1]; j++) {
        row.push((rng() * 2 - 1).toFixed(2));
      }
      w.push(row);
    }
    weights.push(w);
  }

  // Fixed activations to show
  const activations = [
    [0.80, 0.55, 0.20],
    [null, null, null, null],
    [null, null, null, null],
    [null, null],
  ];

  function sigmoid(x) { return 1 / (1 + Math.exp(-x)); }

  function computeActivations() {
    for (let l = 1; l < LAYERS.length; l++) {
      for (let j = 0; j < LAYERS[l]; j++) {
        let z = 0;
        for (let i = 0; i < LAYERS[l-1]; i++) {
          z += activations[l-1][i] * +weights[l-1][i][j];
        }
        activations[l][j] = l === LAYERS.length - 1 ? +sigmoid(z).toFixed(3) : +Math.max(0, z).toFixed(3);
      }
    }
  }

  let phase = -1; // -1=idle, 0=input, 1=h1, 2=h2, 3=output, 4=done

  function getPositions() {
    const W = svg.clientWidth || 640, H = 360;
    const M = {t:40, b:40, l:60, r:60};
    const iW = W - M.l - M.r;
    const layerXs = LAYERS.map((_, i) => M.l + i / (LAYERS.length - 1) * iW);
    const positions = LAYERS.map((n, l) => {
      const xs = Array(n).fill(layerXs[l]);
      const ys = n === 1
        ? [(H - M.t - M.b) / 2 + M.t]
        : Array.from({length: n}, (_, i) => M.t + (H - M.t - M.b) * i / (n - 1));
      return xs.map((x, i) => ({ x, y: ys[i] }));
    });
    return { W, H, positions };
  }

  function draw(highlightLayer) {
    svg.innerHTML = '';
    computeActivations();
    const { W, H, positions } = getPositions();
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

    // Draw edges
    for (let l = 0; l < LAYERS.length - 1; l++) {
      const dimmed = highlightLayer >= 0 && highlightLayer !== l + 1;
      for (let i = 0; i < LAYERS[l]; i++) {
        for (let j = 0; j < LAYERS[l+1]; j++) {
          const w = +weights[l][i][j];
          const line = ns('line');
          line.setAttribute('x1', positions[l][i].x); line.setAttribute('y1', positions[l][i].y);
          line.setAttribute('x2', positions[l+1][j].x); line.setAttribute('y2', positions[l+1][j].y);
          line.setAttribute('stroke', w >= 0 ? '#818CF8' : '#F9A8D4');
          line.setAttribute('stroke-width', Math.abs(w) * 1.8 + 0.5);
          line.setAttribute('opacity', dimmed ? '0.08' : highlightLayer === l + 1 ? '0.9' : '0.35');
          svg.appendChild(line);
        }
      }
    }

    // Draw nodes
    LAYERS.forEach((n, l) => {
      positions[l].forEach(({x, y}, i) => {
        const active = highlightLayer === l;
        const val = activations[l][i];
        const filled = val !== null && highlightLayer >= l;
        const col = LAYER_COLORS[l];

        const circle = ns('circle');
        circle.setAttribute('cx', x); circle.setAttribute('cy', y); circle.setAttribute('r', NODE_R);
        circle.setAttribute('fill', filled ? col + '22' : '#F8FAFC');
        circle.setAttribute('stroke', active ? col : filled ? col : '#CBD5E1');
        circle.setAttribute('stroke-width', active ? '3' : '2');
        svg.appendChild(circle);

        if (val !== null && highlightLayer >= l) {
          const t = ns('text');
          t.setAttribute('x', x); t.setAttribute('y', y + 5);
          t.setAttribute('text-anchor', 'middle'); t.setAttribute('font-size', '.72rem');
          t.setAttribute('font-weight', '800'); t.setAttribute('fill', col);
          t.setAttribute('font-family', 'monospace');
          t.textContent = (+val).toFixed(2);
          svg.appendChild(t);
        } else {
          const t = ns('text');
          t.setAttribute('x', x); t.setAttribute('y', y + 5);
          t.setAttribute('text-anchor', 'middle'); t.setAttribute('font-size', '.72rem');
          t.setAttribute('fill', '#94A3B8'); t.setAttribute('font-family', 'system-ui, sans-serif');
          t.textContent = '?';
          svg.appendChild(t);
        }
      });

      // Layer label
      const lx = positions[l][0].x;
      const ly = H - 12;
      const t = ns('text');
      t.setAttribute('x', lx); t.setAttribute('y', ly);
      t.setAttribute('text-anchor', 'middle'); t.setAttribute('font-size', '.65rem');
      t.setAttribute('fill', highlightLayer === l ? LAYER_COLORS[l] : '#94A3B8');
      t.setAttribute('font-weight', highlightLayer === l ? '700' : '400');
      t.setAttribute('font-family', 'system-ui, sans-serif');
      t.textContent = LAYER_LABELS[l].replace('\n', ' ');
      svg.appendChild(t);
    });
  }

  const phases = [
    { layer: 0, badge: 'Inputs', desc: 'The three input features (e.g. sepal length, width, petal length) are fed into the network as numbers. Each value flows along every connection to the first hidden layer.' },
    { layer: 1, badge: 'Hidden layer 1', desc: 'Each of the 4 neurons computes a weighted sum of the 3 inputs, adds a bias, then applies ReLU. Negative values become zero; positive values pass through unchanged.' },
    { layer: 2, badge: 'Hidden layer 2', desc: 'A second hidden layer refines the representation. The network can now detect combinations of features learned by layer 1 — effectively asking "are these patterns present?"' },
    { layer: 3, badge: 'Output', desc: 'The final 2 neurons output probabilities (via sigmoid): one per class. The class with the higher value is the prediction. In this example the network is fairly confident in class 1.' },
    { layer: 4, badge: 'Done', desc: 'Forward pass complete. In a real training run, the loss is computed next (how wrong was the prediction?), then backpropagation assigns blame to each weight, and gradient descent updates them.' },
  ];

  function step() {
    phase++;
    if (phase >= phases.length) { phase = phases.length - 1; runBtn.disabled = true; }
    const p = phases[Math.min(phase, phases.length-1)];
    badge.innerHTML = `<span style="width:8px;height:8px;border-radius:50%;background:${LAYER_COLORS[Math.min(p.layer, 3)]};display:inline-block;"></span>${p.badge}`;
    descEl.textContent = p.desc;
    draw(p.layer > 3 ? 4 : p.layer);
  }

  runBtn.addEventListener('click', step);
  resetBtn.addEventListener('click', () => {
    phase = -1;
    badge.innerHTML = '';
    descEl.textContent = '';
    runBtn.disabled = false;
    // reset activations for hidden/output layers
    for (let l = 1; l < LAYERS.length; l++) activations[l] = activations[l].map(() => null);
    draw(-1);
  });

  draw(-1);
  badge.innerHTML = '';
  descEl.textContent = 'Click "Run Forward Pass" to watch values propagate through the network layer by layer.';
})();

// ── LOSS CURVE ──
(function initLossCurve() {
  const svg = document.getElementById('loss-svg');
  const playBtn = document.getElementById('loss-play');
  const resetBtn = document.getElementById('loss-reset');
  const lrSlider = document.getElementById('lr-slider');
  const lrVal = document.getElementById('lr-val');
  const descEl = document.getElementById('loss-desc');
  if (!svg || !playBtn) return;

  const ns = tag => document.createElementNS('http://www.w3.org/2000/svg', tag);
  let animFrame = null;
  let epoch = 0;
  let trainLosses = [], valLosses = [];

  function generateLoss(lr) {
    const rng = mulberry32(7);
    const EPOCHS = 60;
    const trainL = [], valL = [];
    let tl = 2.5, vl = 2.8;
    const overfit_start = 35;
    for (let e = 0; e <= EPOCHS; e++) {
      const decay = Math.exp(-lr * 40 * e / EPOCHS);
      const noise = (rng() - 0.5) * 0.05;
      tl = 0.18 + 2.0 * decay + noise;
      const overfit_penalty = e > overfit_start ? (e - overfit_start) * 0.008 * (lr / 0.01) : 0;
      vl = 0.28 + 2.2 * Math.exp(-lr * 35 * e / EPOCHS) + (rng()-0.5)*0.08 + overfit_penalty;
      trainL.push(Math.max(0.1, tl));
      valL.push(Math.max(0.18, vl));
    }
    return { trainL, valL };
  }

  function draw() {
    svg.innerHTML = '';
    const W = svg.clientWidth || 600, H = 220;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const M = {t:20, r:30, b:40, l:50};
    const iW = W - M.l - M.r, iH = H - M.t - M.b;
    const EPOCHS = trainLosses.length - 1;
    if (EPOCHS < 1) return;
    const yMax = 2.8, yMin = 0;
    const px = i => M.l + i / EPOCHS * iW;
    const py = v => M.t + (1 - (v - yMin)/(yMax - yMin)) * iH;

    const bg = ns('rect');
    bg.setAttribute('x', M.l); bg.setAttribute('y', M.t);
    bg.setAttribute('width', iW); bg.setAttribute('height', iH);
    bg.setAttribute('fill', '#F8FAFC'); bg.setAttribute('rx', '6');
    svg.appendChild(bg);

    [0, 0.5, 1, 1.5, 2, 2.5].forEach(v => {
      const l = ns('line');
      l.setAttribute('x1', M.l); l.setAttribute('x2', M.l+iW);
      l.setAttribute('y1', py(v)); l.setAttribute('y2', py(v));
      l.setAttribute('stroke', '#E2E8F0'); l.setAttribute('stroke-width', '1');
      svg.appendChild(l);
      const t = ns('text');
      t.setAttribute('x', M.l-6); t.setAttribute('y', py(v)+4);
      t.setAttribute('text-anchor','end'); t.setAttribute('font-size','.65rem');
      t.setAttribute('fill','#64748B'); t.setAttribute('font-family','system-ui, sans-serif');
      t.textContent = v.toFixed(1);
      svg.appendChild(t);
    });

    [0, 15, 30, 45, 60].forEach(e => {
      if (e > EPOCHS) return;
      const t = ns('text');
      t.setAttribute('x', px(e)); t.setAttribute('y', M.t+iH+16);
      t.setAttribute('text-anchor','middle'); t.setAttribute('font-size','.65rem');
      t.setAttribute('fill','#64748B'); t.setAttribute('font-family','system-ui, sans-serif');
      t.textContent = `Epoch ${e}`;
      svg.appendChild(t);
    });

    function plotLine(data, color, dash) {
      if (data.length < 2) return;
      const pts = data.map((v,i) => `${px(i)},${py(v)}`).join(' ');
      const p = ns('polyline');
      p.setAttribute('points', pts);
      p.setAttribute('fill', 'none');
      p.setAttribute('stroke', color);
      p.setAttribute('stroke-width', '2');
      if (dash) p.setAttribute('stroke-dasharray', '5,3');
      p.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(p);
    }

    const drawn_epoch = epoch;
    plotLine(trainLosses.slice(0, drawn_epoch + 1), '#4F46E5', false);
    plotLine(valLosses.slice(0, drawn_epoch + 1), '#DB2777', true);

    // Legend
    ['#4F46E5 Training loss', '#DB2777 Validation loss'].forEach((s, i) => {
      const [col, lbl] = s.split(' ');
      const lx = M.l + 20 + i*130;
      const l = ns('line');
      l.setAttribute('x1', lx); l.setAttribute('x2', lx+24);
      l.setAttribute('y1', M.t+8); l.setAttribute('y2', M.t+8);
      l.setAttribute('stroke', col); l.setAttribute('stroke-width', '2');
      if (i===1) l.setAttribute('stroke-dasharray','5,3');
      svg.appendChild(l);
      const t = ns('text');
      t.setAttribute('x', lx+28); t.setAttribute('y', M.t+12);
      t.setAttribute('font-size','.7rem'); t.setAttribute('fill','#475569');
      t.setAttribute('font-family','system-ui, sans-serif');
      t.textContent = lbl + ' loss';
      svg.appendChild(t);
    });
  }

  function updateDesc() {
    const lr = +lrSlider.value;
    if (epoch < 5) {
      descEl.textContent = 'Training just started — loss is high, the network is making poor predictions.';
    } else if (epoch < 25) {
      descEl.textContent = 'Loss is dropping quickly — the network is rapidly learning useful patterns.';
    } else if (epoch < 40) {
      descEl.textContent = 'Progress is slowing — diminishing returns as the model nears its optimal.';
    } else {
      const overfit = valLosses[epoch] > valLosses[30] + 0.05;
      if (overfit) {
        descEl.textContent = 'Validation loss is rising while training loss keeps falling — this is overfitting. The model is memorising the training data rather than generalising.';
      } else {
        descEl.textContent = 'The model has converged. Training and validation loss are close — good generalisation.';
      }
    }
  }

  function animate() {
    if (epoch >= trainLosses.length - 1) {
      playBtn.disabled = false;
      playBtn.textContent = '▶ Train again';
      updateDesc();
      return;
    }
    epoch++;
    draw();
    updateDesc();
    animFrame = setTimeout(animate, 60);
  }

  function init() {
    const lr = +lrSlider.value;
    const { trainL, valL } = generateLoss(lr);
    trainLosses = trainL;
    valLosses = valL;
    epoch = 0;
    draw();
  }

  lrSlider.addEventListener('input', function() {
    lrVal.textContent = (+this.value).toFixed(3);
    clearTimeout(animFrame);
    init();
    playBtn.disabled = false;
    playBtn.textContent = '▶ Train';
    descEl.textContent = '';
  });

  playBtn.addEventListener('click', () => {
    if (epoch >= trainLosses.length - 1) { epoch = 0; draw(); }
    playBtn.disabled = true;
    playBtn.textContent = '⏳ Training…';
    animate();
  });

  resetBtn.addEventListener('click', () => {
    clearTimeout(animFrame);
    init();
    playBtn.disabled = false;
    playBtn.textContent = '▶ Train';
    descEl.textContent = '';
  });

  init();
})();

// ── GRADIENT DESCENT ──
(function initGradientDescent() {
  const svg = document.getElementById('gd-svg');
  const stepBtn = document.getElementById('gd-step');
  const runBtn = document.getElementById('gd-run');
  const resetBtn = document.getElementById('gd-reset');
  const lrSlider = document.getElementById('gd-lr');
  const lrValEl = document.getElementById('gd-lr-val');
  const infoEl = document.getElementById('gd-info');
  const hintEl = document.getElementById('gd-hint');
  if (!svg || !stepBtn) return;

  const ns = tag => document.createElementNS('http://www.w3.org/2000/svg', tag);

  // Loss landscape: L(w) = 0.8*w^2 + 0.3*sin(4w) (non-convex but simple)
  const loss = w => 0.8*w*w + 0.3*Math.sin(4*w);
  const grad = w => 1.6*w + 1.2*Math.cos(4*w);

  let w = 3.0;
  let stepCount = 0;
  let history = [];
  let running = false;
  let animRef = null;

  function getLr() { return +lrSlider.value; }

  function draw() {
    svg.innerHTML = '';
    const W = svg.clientWidth || 440, H = 280;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const M = {t:20, r:20, b:50, l:60};
    const iW = W - M.l - M.r, iH = H - M.t - M.b;
    const wMin = -4, wMax = 4, lMin = -0.4, lMax = 10;
    const px = wv => M.l + (wv - wMin)/(wMax - wMin) * iW;
    const py = lv => M.t + (1 - (lv - lMin)/(lMax - lMin)) * iH;

    const bg = ns('rect');
    bg.setAttribute('x', M.l); bg.setAttribute('y', M.t);
    bg.setAttribute('width', iW); bg.setAttribute('height', iH);
    bg.setAttribute('fill', '#F8FAFC'); bg.setAttribute('rx', '6');
    svg.appendChild(bg);

    // Axes labels
    const xLbl = ns('text');
    xLbl.setAttribute('x', M.l+iW/2); xLbl.setAttribute('y', H-6);
    xLbl.setAttribute('text-anchor','middle'); xLbl.setAttribute('font-size','.72rem');
    xLbl.setAttribute('fill','#64748B'); xLbl.setAttribute('font-family','system-ui, sans-serif');
    xLbl.textContent = 'Weight (w)';
    svg.appendChild(xLbl);

    const yLbl = ns('text');
    yLbl.setAttribute('x', 14); yLbl.setAttribute('y', M.t+iH/2);
    yLbl.setAttribute('text-anchor','middle'); yLbl.setAttribute('font-size','.72rem');
    yLbl.setAttribute('fill','#64748B'); yLbl.setAttribute('font-family','system-ui, sans-serif');
    yLbl.setAttribute('transform', `rotate(-90, 14, ${M.t+iH/2})`);
    yLbl.textContent = 'Loss L(w)';
    svg.appendChild(yLbl);

    // Grid
    [0, 2, 4, 6, 8].forEach(lv => {
      const l = ns('line');
      l.setAttribute('x1', M.l); l.setAttribute('x2', M.l+iW);
      l.setAttribute('y1', py(lv)); l.setAttribute('y2', py(lv));
      l.setAttribute('stroke','#E2E8F0'); l.setAttribute('stroke-width','1');
      svg.appendChild(l);
    });
    [-4,-2,0,2,4].forEach(wv => {
      const t = ns('text');
      t.setAttribute('x', px(wv)); t.setAttribute('y', M.t+iH+16);
      t.setAttribute('text-anchor','middle'); t.setAttribute('font-size','.65rem');
      t.setAttribute('fill','#64748B'); t.setAttribute('font-family','system-ui, sans-serif');
      t.textContent = wv;
      svg.appendChild(t);
    });

    // Loss curve
    const N = 400;
    const pts = [];
    for (let i = 0; i <= N; i++) {
      const wv = wMin + i/N * (wMax - wMin);
      const lv = Math.min(lMax, Math.max(lMin, loss(wv)));
      pts.push(`${px(wv)},${py(lv)}`);
    }
    const curve = ns('polyline');
    curve.setAttribute('points', pts.join(' '));
    curve.setAttribute('fill','none'); curve.setAttribute('stroke','#94A3B8'); curve.setAttribute('stroke-width','2');
    svg.appendChild(curve);

    // History trail
    if (history.length > 1) {
      const trailPts = history.map(wv => `${px(wv)},${py(loss(wv))}`).join(' ');
      const trail = ns('polyline');
      trail.setAttribute('points', trailPts);
      trail.setAttribute('fill','none'); trail.setAttribute('stroke','#4F46E5');
      trail.setAttribute('stroke-width','1.5'); trail.setAttribute('stroke-dasharray','3,2');
      trail.setAttribute('opacity','0.5');
      svg.appendChild(trail);
    }

    // Current ball
    const bx = px(w), by = py(loss(w));
    const shadow = ns('ellipse');
    shadow.setAttribute('cx', bx); shadow.setAttribute('cy', by+3);
    shadow.setAttribute('rx', '12'); shadow.setAttribute('ry','5');
    shadow.setAttribute('fill','rgba(79,70,229,0.15)');
    svg.appendChild(shadow);

    const ball = ns('circle');
    ball.setAttribute('cx', bx); ball.setAttribute('cy', by); ball.setAttribute('r', '10');
    ball.setAttribute('fill','#4F46E5'); ball.setAttribute('stroke','white'); ball.setAttribute('stroke-width','2');
    svg.appendChild(ball);

    infoEl.innerHTML =
      `<table style="width:100%;font-size:.83rem;border-collapse:collapse;">
        <tr><td style="color:var(--muted);padding:.2rem 0;">Step</td><td style="font-weight:700;font-variant-numeric:tabular-nums;">${stepCount}</td></tr>
        <tr><td style="color:var(--muted);padding:.2rem 0;">Weight w</td><td style="font-weight:700;font-variant-numeric:tabular-nums;">${w.toFixed(4)}</td></tr>
        <tr><td style="color:var(--muted);padding:.2rem 0;">Loss L(w)</td><td style="font-weight:700;font-variant-numeric:tabular-nums;">${loss(w).toFixed(4)}</td></tr>
        <tr><td style="color:var(--muted);padding:.2rem 0;">Gradient</td><td style="font-weight:700;font-variant-numeric:tabular-nums;">${grad(w).toFixed(4)}</td></tr>
        <tr><td style="color:var(--muted);padding:.2rem 0;">Learning rate η</td><td style="font-weight:700;font-variant-numeric:tabular-nums;">${getLr().toFixed(2)}</td></tr>
      </table>`;

    if (Math.abs(grad(w)) < 0.01) {
      hintEl.textContent = 'Converged — gradient is near zero, found a minimum!';
    } else if (getLr() >= 0.5 && stepCount > 3 && loss(w) > 2) {
      hintEl.textContent = 'Learning rate too high — the ball is bouncing around instead of converging!';
    } else {
      hintEl.textContent = '';
    }
  }

  function doStep() {
    const g = grad(w);
    history.push(w);
    w = w - getLr() * g;
    stepCount++;
    draw();
  }

  stepBtn.addEventListener('click', () => {
    if (Math.abs(grad(w)) > 0.001) doStep();
  });

  runBtn.addEventListener('click', () => {
    clearTimeout(animRef);
    function loop() {
      if (Math.abs(grad(w)) > 0.005 && stepCount < 200) {
        doStep();
        animRef = setTimeout(loop, 60);
      }
    }
    loop();
  });

  resetBtn.addEventListener('click', () => {
    clearTimeout(animRef);
    w = 3.0; stepCount = 0; history = [];
    draw();
  });

  lrSlider.addEventListener('input', function() {
    lrValEl.textContent = (+this.value).toFixed(2);
  });

  draw();
})();

// ── KEY TERMS TABLE ──
(function fillTerms() {
  const tbody = document.getElementById('terms-table');
  if (!tbody) return;
  const terms = [
    ['Epoch', 'One full pass through the entire training dataset. Training usually takes tens to hundreds of epochs.'],
    ['Batch / Mini-batch', 'A subset of training data processed together before one weight update. Smaller batches add noise (regularising effect); larger batches are faster but may generalise less well.'],
    ['Learning rate (η)', 'How big a step to take in the direction of the gradient. Too large → diverges; too small → very slow convergence.'],
    ['Overfitting', 'When the model memorises the training data and fails to generalise. Signs: training loss keeps falling, validation loss starts rising.'],
    ['Dropout', 'Randomly zeroing neurons during training to prevent overfitting — forces the network to learn redundant representations.'],
    ['Batch normalisation', 'Normalising activations within each mini-batch, which stabilises and speeds up training dramatically.'],
    ['Transfer learning', 'Starting from a pre-trained model and fine-tuning it on your task. Saves compute and often achieves better results with far less data.'],
    ['Hyperparameters', 'Settings chosen before training: learning rate, batch size, architecture depth, dropout rate. Not learned from data.'],
    ['Loss function', 'The objective being minimised. Cross-entropy for classification; MSE for regression. Choice depends on the problem type.'],
    ['Softmax', 'An output-layer activation that converts raw scores (logits) into a probability distribution summing to 1.'],
    ['Vanishing gradient', 'In deep networks, gradients can shrink to near zero as they propagate back through layers, preventing early layers from learning. Solved by ReLU, residual connections, or batch norm.'],
    ['Residual / skip connection', 'A shortcut that adds a layer\'s input directly to its output (used in ResNet). Allows training very deep networks by preserving gradients.'],
  ];
  terms.forEach(([term, def]) => {
    const tr = document.createElement('tr');
    tr.style.borderBottom = '1px solid var(--border)';
    tr.innerHTML = `<td style="padding:.6rem .75rem; font-weight:600; vertical-align:top;">${term}</td>
                    <td style="padding:.6rem .75rem; color:var(--muted);">${def}</td>`;
    tbody.appendChild(tr);
  });
})();
