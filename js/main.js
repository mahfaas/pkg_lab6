import {
  chain,
  translation,
  scaling,
  rotationX,
  rotationY,
  rotationZ,
  rotationAxis,
  orthoProjection,
  perspectiveProjection,
  applyPoint,
  applyHomogeneous,
  norm,
} from './core/mat4.js';
import { buildLetterSh, LETTER_PARAMS } from './core/model.js';

const AXIS_PRESETS = {
  x: [1, 0, 0],
  y: [0, 1, 0],
  z: [0, 0, 1],
  dxy: [1, 1, 0],
  dxz: [1, 0, 1],
  dyz: [0, 1, 1],
  main: [1, 1, 1],
  alt: [1, -1, 1],
};

const WORLD_AXES = [
  { dir: [1, 0, 0], color: '#e0575d', label: 'X' },
  { dir: [0, 1, 0], color: '#63c98a', label: 'Y' },
  { dir: [0, 0, 1], color: '#5a8de0', label: 'Z' },
];
const AXIS_LEN = 5.5;

const model = buildLetterSh(LETTER_PARAMS);

// Фиксированный видовой поворот сцены: без него камера смотрит строго вдоль
// оси Z, и ось Z проецируется в точку (0, 0, z) → x' = y' = 0 при любом z.
// Rx(-20°) — камера сверху, Ry(25°) — камера справа: классический вид «3/4».
const VIEW_TILT = chain(rotationX(-20), rotationY(25));
const W_EPS = 1e-3;

const DEFAULTS = {
  tx: 0, ty: 0, tz: 0,
  sx: 1, sy: 1, sz: 1,
  ax: 0, ay: 0, az: 0,
  axisAngle: 0,
  axisId: 'z',
};

const st = {
  tx: 0, ty: 0, tz: 0,
  sx: 1, sy: 1, sz: 1,
  ax: 0, ay: 0, az: 0,
  axisId: 'z',
  axisAngle: 0,
  speed: 60,
  animate: false,
  showAxis: true,
  projection: 'persp',
  dist: 10,
  showAxes: true,
  showVertices: true,
  depthCue: true,
  zoom: 40,
};

const $ = (id) => document.getElementById(id);
const canvas = $('scene');
const ctx = canvas.getContext('2d');
let cw = 0;
let ch = 0;
let dpr = 1;
let dirty = true;
let anyClipped = false;

function resizeCanvas() {
  dpr = window.devicePixelRatio || 1;
  cw = canvas.clientWidth;
  ch = canvas.clientHeight;
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
}

function defaultZoom() {
  return Math.max(10, Math.round((Math.min(cw, ch) * 0.5) / 7.5));
}

function modelMatrix() {
  const u = AXIS_PRESETS[st.axisId];
  return chain(
    translation(st.tx, st.ty, st.tz),
    rotationAxis(u[0], u[1], u[2], st.axisAngle),
    rotationZ(st.az),
    rotationY(st.ay),
    rotationX(st.ax),
    scaling(st.sx, st.sy, st.sz),
  );
}

function projectionMatrix() {
  return st.projection === 'persp' ? perspectiveProjection(st.dist) : orthoProjection();
}

// Прогон точки через конвейер: модельная матрица (или null для мировых линий)
// → видовой поворот → проекция → перспективное деление → экранные координаты.
function toView(M, v) {
  const world = M ? applyPoint(M, v) : v;
  return applyPoint(VIEW_TILT, world);
}

function screenFromH(h) {
  return {
    sx: cw / 2 + st.zoom * (h[0] / h[3]),
    sy: ch / 2 - st.zoom * (h[1] / h[3]),
  };
}

// Ближнее отсечение отрезка: w линейно вдоль отрезка, поэтому конец с w ≤ eps
// заменяется точкой с w = eps (параметрически) — отрезок не пропадает целиком.
function projectSegment(P, va, vb) {
  const ha = applyHomogeneous(P, va);
  const hb = applyHomogeneous(P, vb);
  const wa = ha[3];
  const wb = hb[3];
  if (wa <= W_EPS && wb <= W_EPS) return null;
  let t0 = 0;
  let t1 = 1;
  if (wa <= W_EPS) t0 = (W_EPS - wa) / (wb - wa);
  if (wb <= W_EPS) t1 = (W_EPS - wb) / (wa - wb);
  if (t1 - t0 < 1e-9) return null;
  const la = [
    va[0] + t0 * (vb[0] - va[0]),
    va[1] + t0 * (vb[1] - va[1]),
    va[2] + t0 * (vb[2] - va[2]),
  ];
  const lb = [
    va[0] + t1 * (vb[0] - va[0]),
    va[1] + t1 * (vb[1] - va[1]),
    va[2] + t1 * (vb[2] - va[2]),
  ];
  return { a: screenFromH(applyHomogeneous(P, la)), b: screenFromH(applyHomogeneous(P, lb)) };
}

function screenLine(seg, color, width, dash) {
  if (!seg) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(seg.a.sx, seg.a.sy);
  ctx.lineTo(seg.b.sx, seg.b.sy);
  ctx.stroke();
  ctx.restore();
}

function drawWorldAxes(P) {
  for (const a of WORLD_AXES) {
    const [dx, dy, dz] = a.dir;
    const va = toView(null, [-dx * AXIS_LEN, -dy * AXIS_LEN, -dz * AXIS_LEN]);
    const vb = toView(null, [dx * AXIS_LEN, dy * AXIS_LEN, dz * AXIS_LEN]);
    const seg = projectSegment(P, va, vb);
    screenLine(seg, a.color, 1.2);
    const h1 = applyHomogeneous(P, vb);
    if (!seg || h1[3] <= W_EPS) continue;
    const p1 = screenFromH(h1);
    const ux = seg.b.sx - seg.a.sx;
    const uy = seg.b.sy - seg.a.sy;
    const len = Math.hypot(ux, uy);
    if (len < 1) continue;
    const nx = ux / len;
    const ny = uy / len;
    const px = -ny;
    const py = nx;
    ctx.save();
    ctx.strokeStyle = a.color;
    ctx.fillStyle = a.color;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(p1.sx, p1.sy);
    ctx.lineTo(p1.sx - 11 * nx + 4 * px, p1.sy - 11 * ny + 4 * py);
    ctx.lineTo(p1.sx - 11 * nx - 4 * px, p1.sy - 11 * ny - 4 * py);
    ctx.closePath();
    ctx.fill();
    ctx.font = '12px Segoe UI';
    ctx.fillText(a.label, p1.sx + 6 * nx + 4, p1.sy + 6 * ny + 12);
    ctx.restore();
  }
}

// Ось вращения проходит через центр объекта (точку переноса T) — как в M = T·A·R·S.
function drawRotationAxis(P) {
  const u = norm(AXIS_PRESETS[st.axisId]);
  const c = [st.tx, st.ty, st.tz];
  const va = toView(null, [
    c[0] - u[0] * AXIS_LEN,
    c[1] - u[1] * AXIS_LEN,
    c[2] - u[2] * AXIS_LEN,
  ]);
  const vb = toView(null, [
    c[0] + u[0] * AXIS_LEN,
    c[1] + u[1] * AXIS_LEN,
    c[2] + u[2] * AXIS_LEN,
  ]);
  screenLine(projectSegment(P, va, vb), '#ffd27a', 1.4, [7, 6]);
}

function drawLetter(M, P) {
  const viewPts = model.vertices.map((v) => toView(M, v));
  const pts = viewPts.map((v) => {
    const h = applyHomogeneous(P, v);
    return { clipped: h[3] <= W_EPS, z: v[2] };
  });
  anyClipped = pts.some((p) => p.clipped);

  let zmin = Infinity;
  let zmax = -Infinity;
  for (const p of pts) {
    if (!p.clipped) {
      if (p.z < zmin) zmin = p.z;
      if (p.z > zmax) zmax = p.z;
    }
  }
  const zr = zmax - zmin;
  const near = (z) => (st.depthCue && zr > 1e-9 ? (zmax - z) / zr : 1);

  ctx.lineCap = 'round';
  for (const [i, j] of model.edges) {
    const seg = projectSegment(P, viewPts[i], viewPts[j]);
    if (!seg) continue;
    const t = near((viewPts[i][2] + viewPts[j][2]) / 2);
    const alpha = 0.3 + 0.7 * t;
    ctx.strokeStyle = `rgba(77, 163, 255, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 1 + t;
    ctx.beginPath();
    ctx.moveTo(seg.a.sx, seg.a.sy);
    ctx.lineTo(seg.b.sx, seg.b.sy);
    ctx.stroke();
  }

  if (st.showVertices) {
    for (const p of pts) {
      if (p.clipped) continue;
      const alpha = 0.35 + 0.65 * near(p.z);
      ctx.fillStyle = `rgba(126, 224, 163, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function render() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cw, ch);
  const M = modelMatrix();
  const P = projectionMatrix();
  if (st.showAxes) drawWorldAxes(P);
  if (st.showAxis) drawRotationAxis(P);
  drawLetter(M, P);
}

function fmtNum(x) {
  const v = Math.abs(x) < 5e-13 ? 0 : x;
  return v.toFixed(3);
}

function updateInfo() {
  const M = modelMatrix();
  let html = '<table class="matrix">';
  for (let i = 0; i < 4; i++) {
    html += '<tr>';
    for (let j = 0; j < 4; j++) html += `<td>${fmtNum(M[i][j])}</td>`;
    html += '</tr>';
  }
  html += '</table>';
  const u = norm(AXIS_PRESETS[st.axisId]);
  html += `<div class="axisinfo">ось вращения: u = (${u.map((x) => x.toFixed(3)).join('; ')}), θ = ${st.axisAngle.toFixed(0)}°</div>`;
  $('matrixBox').innerHTML = html;

  const projName = st.projection === 'persp'
    ? `центральная (перспективная), d = ${st.dist}`
    : 'параллельная (ортографическая)';
  const status = $('status');
  status.textContent = `${model.vertices.length} вершин · ${model.edges.length} рёбер · проекция: ${projName} · масштаб вида: ${Math.round(st.zoom)} px/ед.`;
  status.classList.toggle('warn', anyClipped);
  if (anyClipped) {
    status.textContent += ' · часть модели позади наблюдателя (w ≤ 0) — эти рёбра не отображаются';
  }
}

const wrap360 = (v) => ((v % 360) + 360) % 360;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function setOutputs() {
  $('txOut').textContent = st.tx.toFixed(1);
  $('tyOut').textContent = st.ty.toFixed(1);
  $('tzOut').textContent = st.tz.toFixed(1);
  $('sxOut').textContent = st.sx.toFixed(2);
  $('syOut').textContent = st.sy.toFixed(2);
  $('szOut').textContent = st.sz.toFixed(2);
  $('axOut').textContent = `${Math.round(st.ax)}°`;
  $('ayOut').textContent = `${Math.round(st.ay)}°`;
  $('azOut').textContent = `${Math.round(st.az)}°`;
  $('aaOut').textContent = `${Math.round(st.axisAngle)}°`;
  $('speedOut').textContent = `${st.speed}°/с`;
  $('distOut').textContent = String(st.dist);
  $('zoomOut').textContent = String(Math.round(st.zoom));
}

function setSliderValues() {
  $('tx').value = st.tx;
  $('ty').value = st.ty;
  $('tz').value = st.tz;
  $('sx').value = st.sx;
  $('sy').value = st.sy;
  $('sz').value = st.sz;
  $('ax').value = Math.round(st.ax);
  $('ay').value = Math.round(st.ay);
  $('az').value = Math.round(st.az);
  $('aa').value = Math.round(st.axisAngle);
  $('zoom').value = Math.round(st.zoom);
}

function bindRange(id, key, outId, format) {
  $(id).addEventListener('input', (e) => {
    st[key] = parseFloat(e.target.value);
    $(outId).textContent = format(st[key]);
    dirty = true;
  });
}

bindRange('tx', 'tx', 'txOut', (v) => v.toFixed(1));
bindRange('ty', 'ty', 'tyOut', (v) => v.toFixed(1));
bindRange('tz', 'tz', 'tzOut', (v) => v.toFixed(1));
bindRange('ax', 'ax', 'axOut', (v) => `${Math.round(v)}°`);
bindRange('ay', 'ay', 'ayOut', (v) => `${Math.round(v)}°`);
bindRange('az', 'az', 'azOut', (v) => `${Math.round(v)}°`);
bindRange('aa', 'axisAngle', 'aaOut', (v) => `${Math.round(v)}°`);
bindRange('speed', 'speed', 'speedOut', (v) => `${v}°/с`);
bindRange('dist', 'dist', 'distOut', (v) => String(v));
bindRange('zoom', 'zoom', 'zoomOut', (v) => String(Math.round(v)));

const scaleSliders = ['sx', 'sy', 'sz'];
function bindScale(id, key, outId) {
  $(id).addEventListener('input', (e) => {
    const value = parseFloat(e.target.value);
    if ($('uniformScale').checked) {
      st.sx = value;
      st.sy = value;
      st.sz = value;
    } else {
      st[key] = value;
    }
    setOutputs();
    setSliderValues();
    dirty = true;
  });
}
bindScale('sx', 'sx', 'sxOut');
bindScale('sy', 'sy', 'syOut');
bindScale('sz', 'sz', 'szOut');

$('uniformScale').addEventListener('change', (e) => {
  if (e.target.checked) {
    st.sx = (st.sx + st.sy + st.sz) / 3;
    st.sy = st.sx;
    st.sz = st.sx;
    setOutputs();
    setSliderValues();
    dirty = true;
  }
});

$('axisPreset').addEventListener('change', (e) => {
  st.axisId = e.target.value;
  dirty = true;
});

$('projection').addEventListener('change', (e) => {
  st.projection = e.target.value;
  dirty = true;
});

for (const [id, key] of [
  ['animate', 'animate'],
  ['showAxis', 'showAxis'],
  ['showAxes', 'showAxes'],
  ['showVertices', 'showVertices'],
  ['depthCue', 'depthCue'],
]) {
  $(id).addEventListener('change', (e) => {
    st[key] = e.target.checked;
    dirty = true;
  });
}

$('resetTransforms').addEventListener('click', () => {
  Object.assign(st, DEFAULTS);
  setOutputs();
  setSliderValues();
  $('axisPreset').value = st.axisId;
  dirty = true;
});

$('resetView').addEventListener('click', () => {
  st.zoom = defaultZoom();
  setOutputs();
  setSliderValues();
  dirty = true;
});

document.querySelectorAll('#tabs button').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b === btn));
    $('sceneView').hidden = btn.dataset.tab !== 'scene';
    $('docsTab').hidden = btn.dataset.tab !== 'docs';
  });
});

let dragging = false;
let lastX = 0;
let lastY = 0;
canvas.addEventListener('pointerdown', (e) => {
  dragging = true;
  lastX = e.clientX;
  lastY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  lastX = e.clientX;
  lastY = e.clientY;
  st.ay = wrap360(st.ay + dx * 0.4);
  st.ax = wrap360(st.ax - dy * 0.4);
  setOutputs();
  setSliderValues();
  dirty = true;
});
canvas.addEventListener('pointerup', () => {
  dragging = false;
});
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  st.zoom = clamp(st.zoom * Math.exp(-e.deltaY * 0.001), 5, 120);
  setOutputs();
  setSliderValues();
  dirty = true;
}, { passive: false });

window.addEventListener('resize', () => {
  resizeCanvas();
  dirty = true;
});

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (st.animate) {
    st.axisAngle = wrap360(st.axisAngle + st.speed * dt);
    setOutputs();
    setSliderValues();
    dirty = true;
  }
  if (dirty) {
    render();
    updateInfo();
    dirty = false;
  }
  requestAnimationFrame(frame);
}

resizeCanvas();
st.zoom = defaultZoom();
setOutputs();
setSliderValues();
requestAnimationFrame(frame);
