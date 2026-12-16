import {
  identity,
  multiply,
  chain,
  translation,
  scaling,
  rotationX,
  rotationY,
  rotationZ,
  rotationAxis,
  rotationAxisThroughPoint,
  applyPoint,
  applyHomogeneous,
  orthoProjection,
  perspectiveProjection,
  dot,
  cross,
  norm,
  det3,
} from '../js/core/mat4.js';
import { buildLetterSh, LETTER_PARAMS } from '../js/core/model.js';

let passed = 0;
let failed = 0;
const failures = [];

function ok(cond, name) {
  if (cond) {
    passed++;
  } else {
    failed++;
    failures.push(name);
    console.error(`FAIL: ${name}`);
  }
}

function closeVec(a, b, eps = 1e-9) {
  return a.every((x, i) => Math.abs(x - b[i]) <= eps);
}

function closeMat(A, B, eps = 1e-9) {
  for (let i = 0; i < A.length; i++) {
    for (let j = 0; j < A[i].length; j++) {
      if (Math.abs(A[i][j] - B[i][j]) > eps) return false;
    }
  }
  return true;
}

function transpose3(M) {
  return [
    [M[0][0], M[1][0], M[2][0]],
    [M[0][1], M[1][1], M[2][1]],
    [M[0][2], M[1][2], M[2][2]],
  ];
}

function mul3(A, B) {
  const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      let s = 0;
      for (let k = 0; k < 3; k++) s += A[i][k] * B[k][j];
      C[i][j] = s;
    }
  }
  return C;
}

const isIdentity3 = (A) => closeMat(A.map((r) => r.slice(0, 3)), identity().map((r) => r.slice(0, 3)));

const rnd = (lo, hi) => lo + Math.random() * (hi - lo);
const rndUnit = () => norm([rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)]);
const rndPoint = () => [rnd(-5, 5), rnd(-5, 5), rnd(-5, 5)];

// ---------- базовые операции ----------

const p0 = [1.5, -2.25, 3.75];
ok(closeVec(applyPoint(identity(), p0), p0), 'единичная матрица не меняет точку');
const A = translation(1, 2, 3);
ok(closeMat(multiply(A, identity()), A) && closeMat(multiply(identity(), A), A), 'I·A = A·I = A');
ok(closeMat(multiply(multiply(A, translation(4, 5, 6)), translation(-1, -1, -1)),
  multiply(A, multiply(translation(4, 5, 6), translation(-1, -1, -1)))), 'ассоциативность умножения');

// ---------- перенос ----------

ok(closeVec(applyPoint(translation(2, -3, 0.5), [1, 1, 1]), [3, -2, 1.5]), 'перенос сдвигает точку');
ok(closeVec(applyPoint(chain(translation(1, 2, 3), translation(4, 5, 6)), p0),
  applyPoint(translation(5, 7, 9), p0)), 'T(a)·T(b) = T(a+b)');
ok(closeMat(chain(translation(1, 2, 3), translation(-1, -2, -3)), identity()), 'обратный перенос');

// ---------- масштабирование ----------

ok(closeVec(applyPoint(scaling(2, 0.5, 3), [1, 2, 3]), [2, 1, 9]), 'масштабирование растягивает точку');
ok(closeVec(applyPoint(chain(scaling(2, 2, 2), scaling(3, 3, 3)), p0),
  applyPoint(scaling(6, 6, 6), p0)), 'S(a)·S(b) = S(ab)');
ok(closeMat(chain(scaling(2, 3, 4), scaling(0.5, 1 / 3, 0.25)), identity()), 'обратное масштабирование');

// ---------- вращения вокруг координатных осей ----------

ok(closeVec(applyPoint(rotationX(90), [0, 1, 0]), [0, 0, 1]), 'Rx(90°): OY -> OZ');
ok(closeVec(applyPoint(rotationX(180), [0, 1, 0]), [0, -1, 0]), 'Rx(180°): OY -> -OY');
ok(closeVec(applyPoint(rotationX(-90), [0, 0, 1]), [0, 1, 0]), 'Rx(-90°): OZ -> OY');
ok(closeVec(applyPoint(rotationY(90), [0, 0, 1]), [1, 0, 0]), 'Ry(90°): OZ -> OX');
ok(closeVec(applyPoint(rotationY(180), [1, 0, 0]), [-1, 0, 0]), 'Ry(180°): OX -> -OX');
ok(closeVec(applyPoint(rotationZ(90), [1, 0, 0]), [0, 1, 0]), 'Rz(90°): OX -> OY');
ok(closeVec(applyPoint(rotationZ(-90), [0, 1, 0]), [1, 0, 0]), 'Rz(-90°): OY -> OX');

for (const [name, R] of [['Rx', rotationX], ['Ry', rotationY], ['Rz', rotationZ]]) {
  const deg = rnd(-360, 360);
  const M = R(deg);
  const R3 = M.map((r) => r.slice(0, 3));
  ok(isIdentity3(mul3(R3, transpose3(R3))), `${name}(${deg.toFixed(1)}°): R·Rt = I (ортогональность)`);
  ok(Math.abs(det3(R3) - 1) < 1e-9, `${name}(${deg.toFixed(1)}°): det R = 1`);
  const v = rndPoint();
  ok(Math.abs(Math.hypot(...applyPoint(M, v)) - Math.hypot(...v)) < 1e-9,
    `${name}(${deg.toFixed(1)}°): длина вектора сохраняется`);
}

const rx90ry90 = applyPoint(chain(rotationX(90), rotationY(90)), [1, 2, 3]);
const ry90rx90 = applyPoint(chain(rotationY(90), rotationX(90)), [1, 2, 3]);
ok(!closeVec(rx90ry90, ry90rx90, 1e-6), 'вращения некоммутативны: Rx·Ry != Ry·Rx');

// ---------- вращение вокруг произвольной оси (Родриг) ----------

ok(closeMat(rotationAxis(0, 0, 1, 77.5), rotationZ(77.5)), 'ось (0,0,1) совпадает с Rz');
ok(closeMat(rotationAxis(1, 0, 0, -123.4), rotationX(-123.4)), 'ось (1,0,0) совпадает с Rx');
ok(closeMat(rotationAxis(0, 3, 0, 45), rotationY(45)), 'ось (0,3,0) совпадает с Ry (нормировка)');
ok(closeMat(rotationAxis(2, 0, 0, 0), identity()), 'нулевой угол — тождество');
ok(closeMat(rotationAxis(1, 1, 1, 360), identity(), 1e-12), 'поворот на 360° — тождество');

for (let i = 0; i < 50; i++) {
  const u = rndUnit();
  const theta = rnd(-360, 360);
  const v = rndPoint();
  const c = Math.cos((theta * Math.PI) / 180);
  const s = Math.sin((theta * Math.PI) / 180);
  const expected = [
    v[0] * c + cross(u, v)[0] * s + u[0] * dot(u, v) * (1 - c),
    v[1] * c + cross(u, v)[1] * s + u[1] * dot(u, v) * (1 - c),
    v[2] * c + cross(u, v)[2] * s + u[2] * dot(u, v) * (1 - c),
  ];
  ok(closeVec(applyPoint(rotationAxis(...u, theta), v), expected),
    `векторная формула Родрига == матрица (u=${u.map((x) => x.toFixed(2))}, θ=${theta.toFixed(1)}°)`);
}

for (let i = 0; i < 20; i++) {
  const u = rndUnit();
  const theta = rnd(-360, 360);
  const M = rotationAxis(...u, theta);
  ok(closeVec(applyPoint(M, u), u, 1e-12), 'ось неподвижна: R·u = u');
  const v = rndPoint();
  ok(Math.abs(Math.hypot(...applyPoint(M, v)) - Math.hypot(...v)) < 1e-9, 'Родриг: длина сохраняется');
  ok(Math.abs(det3(M) - 1) < 1e-9, 'Родриг: det R = 1');
  const a = rndPoint();
  const b = rndPoint();
  ok(Math.abs(dot(applyPoint(M, a), applyPoint(M, b)) - dot(a, b)) < 1e-9, 'Родриг: углы сохраняются');
}

const u1 = rndUnit();
ok(closeMat(chain(rotationAxis(...u1, 40), rotationAxis(...u1, 25)),
  rotationAxis(...u1, 65)), 'вращения вокруг одной оси складываются: R(40°)·R(25°) = R(65°)');

ok(closeVec(applyPoint(rotationAxis(1, 1, 1, 120), [1, 0, 0]), [0, 1, 0]), 'ось (1,1,1), 120°: OX -> OY');
ok(closeVec(applyPoint(rotationAxis(1, 1, 1, 120), [0, 1, 0]), [0, 0, 1]), 'ось (1,1,1), 120°: OY -> OZ');
ok(closeVec(applyPoint(rotationAxis(1, 1, 1, 120), [0, 0, 1]), [1, 0, 0]), 'ось (1,1,1), 120°: OZ -> OX');

// эквивалентность способу «совместить ось с OZ, повернуть, вернуть»
function fiveStepRotation(u, deg) {
  const s = Math.hypot(u[0], u[1]);
  const phi = (Math.atan2(u[1], u[0]) * 180) / Math.PI;
  const beta = (-Math.atan2(s, u[2]) * 180) / Math.PI;
  const align = chain(rotationY(beta), rotationZ(-phi));
  const undo = chain(rotationZ(phi), rotationY(-beta));
  return chain(undo, rotationZ(deg), align);
}
for (const u of [[1, 0, 0], [0, 1, 0], [0, 0, 1], norm([1, 1, 0]), norm([1, 2, 3]), norm([-2, 1, 0.5]), norm([0.3, -0.5, 0.8])]) {
  const deg = rnd(-180, 180);
  ok(closeMat(fiveStepRotation(u, deg), rotationAxis(...u, deg), 1e-9),
    `композиция из 5 поворотов == Родриг (u=(${u.map((x) => x.toFixed(2))}))`);
}

// проверка через кватернионы
function quatMul(a, b) {
  return [
    a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
    a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
    a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
    a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
  ];
}
function quatRotate(q, v) {
  const p = [0, v[0], v[1], v[2]];
  const qc = [q[0], -q[1], -q[2], -q[3]];
  const r = quatMul(quatMul(q, p), qc);
  return [r[1], r[2], r[3]];
}
for (let i = 0; i < 20; i++) {
  const u = rndUnit();
  const half = (rnd(-360, 360) * Math.PI) / 360;
  const q = [Math.cos(half), u[0] * Math.sin(half), u[1] * Math.sin(half), u[2] * Math.sin(half)];
  const deg = (half * 2 * 180) / Math.PI;
  const v = rndPoint();
  ok(closeVec(applyPoint(rotationAxis(...u, deg), v), quatRotate(q, v), 1e-9), 'кватернионное вращение == Родриг');
}

// ось через произвольную точку
const P0 = [2, -1, 3];
const uAx = norm([1, 2, 2]);
const Rt = rotationAxisThroughPoint(...P0, ...uAx, 137);
ok(closeVec(applyPoint(Rt, P0), P0), 'точка на оси неподвижна');
ok(closeMat(Rt, chain(translation(...P0), rotationAxis(...uAx, 137), translation(-P0[0], -P0[1], -P0[2]))),
  'T(p)·R·T(-p) структура');

// ---------- проекции ----------

const ortho = orthoProjection();
ok(applyHomogeneous(ortho, [3, -7, 12])[3] === 1, 'ортографическая: w = 1');
ok(applyHomogeneous(ortho, [3, -7, 12])[2] === 0, 'ортографическая: z отбрасывается');

const d = 10;
const persp = perspectiveProjection(d);
for (let i = 0; i < 30; i++) {
  const v = [rnd(-5, 5), rnd(-5, 5), rnd(-9, 9)];
  const h = applyHomogeneous(persp, v);
  const expected = [v[0] * d / (v[2] + d), v[1] * d / (v[2] + d)];
  ok(closeVec([h[0] / h[3], h[1] / h[3]], expected), `перспектива: формула подобных треугольников (z=${v[2].toFixed(2)})`);
  ok(Math.abs(h[3] - (1 + v[2] / d)) < 1e-12, 'перспектива: w = 1 + z/d');
}
ok(closeVec(applyHomogeneous(persp, [4, -3, 0]).slice(0, 2), [4, -3]), 'плоскость z = 0 не искажается');
ok(Math.abs(applyHomogeneous(persp, [5, 0, 8])[0] / applyHomogeneous(persp, [5, 0, 8])[3]) < 5,
  'перспективное сокращение: дальняя точка ближе к центру');

// вырожденность: при наблюдателе на самой оси Z ось Z проецируется в точку
{
  let allCenter = true;
  for (const z of [-3, 0, 5, 4.7]) {
    const h = applyHomogeneous(persp, [0, 0, z]);
    if (Math.abs(h[0]) > 1e-12 || Math.abs(h[1]) > 1e-12) allCenter = false;
  }
  ok(allCenter, 'вырожденность: точки (0,0,z) проецируются в (0,0) при любом z');

  const V = chain(rotationX(-20), rotationY(25));
  const hv = applyHomogeneous(persp, applyPoint(V, [0, 0, 5]));
  ok(Math.abs(hv[0]) > 1e-6 && Math.abs(hv[1]) > 1e-6,
    'видовой поворот V = Rx(-20°)·Ry(25°) устраняет вырожденность оси Z');

  const camPos = applyPoint(chain(rotationY(-25), rotationX(20)), [0, 0, -10]);
  ok(camPos[0] > 0 && camPos[1] > 0 && camPos[2] < 0,
    'камера V⁻¹·(0,0,-10) сверху-справа-спереди');
}

// ---------- полный конвейер: численный пример из отчёта ----------

const Mfull = chain(translation(2, 0, 0), rotationZ(90), scaling(1, 0.5, 1));
const vLetter = [-3, -4, -1];
ok(closeVec(applyPoint(Mfull, vLetter), [4, -3, -1]), 'конвейер (шаг 1): M·v = (4, -3, -1)');
const hFull = applyHomogeneous(persp, applyPoint(Mfull, vLetter));
const k = 40;
const cx = 400;
const cy = 300;
const sx = cx + k * (hFull[0] / hFull[3]);
const sy = cy - k * (hFull[1] / hFull[3]);
ok(closeVec([sx, sy], [400 + 160 / 0.9, 300 + 120 / 0.9], 1e-9), 'конвейер (шаг 2): экранные координаты (577,(7); 433,(3))');

// ---------- модель буквы «Ш» ----------

const letter = buildLetterSh(LETTER_PARAMS);
ok(letter.vertices.length === 24, 'модель: 24 вершины');
ok(letter.edges.length === 36, 'модель: 36 рёбер');

let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity, zminM = Infinity, zmaxM = -Infinity;
for (const [x, y, z] of letter.vertices) {
  xmin = Math.min(xmin, x); xmax = Math.max(xmax, x);
  ymin = Math.min(ymin, y); ymax = Math.max(ymax, y);
  zminM = Math.min(zminM, z); zmaxM = Math.max(zmaxM, z);
}
ok(xmin === -3 && xmax === 3 && ymin === -4 && ymax === 4 && zminM === -1 && zmaxM === 1,
  'модель центрирована: габариты ±3 × ±4 × ±1');

let pairs = true;
for (let i = 0; i < 12; i++) {
  const f = letter.vertices[i];
  const b = letter.vertices[i + 12];
  if (f[0] !== b[0] || f[1] !== b[1] || f[2] !== -b[2]) pairs = false;
}
ok(pairs, 'лицевая и задняя грани конгруэнтны (зеркальны по z)');

let edgesValid = true;
const edgeSet = new Set();
for (const [i, j] of letter.edges) {
  if (i < 0 || i >= 24 || j < 0 || j >= 24 || i === j) edgesValid = false;
  const key = i < j ? `${i}-${j}` : `${j}-${i}`;
  if (edgeSet.has(key)) edgesValid = false;
  edgeSet.add(key);
}
ok(edgesValid, 'рёбра корректны: индексы в диапазоне, без петель и дублей');

const deg = new Array(24).fill(0);
const parent = Array.from({ length: 24 }, (_, i) => i);
const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
for (const [i, j] of letter.edges) {
  deg[i]++;
  deg[j]++;
  parent[find(i)] = find(j);
}
ok(deg.slice(0, 12).every((x) => x === 3) && deg.slice(12).every((x) => x === 3),
  'каждая вершина контура: 2 ребра грани + 1 соединительное');
ok(new Set(Array.from({ length: 24 }, (_, i) => find(i))).size === 1, 'каркас связен (одна компонента)');

const frontCycle = letter.edges.slice(0, 12);
const cycleOk = frontCycle.every(([a, b], i) => a === i && b === (i + 1) % 12);
ok(cycleOk, 'контур лицевой грани — замкнутый 12-угольник (обход по порядку)');

// ---------- итог ----------

console.log(`\nПройдено: ${passed}, ошибок: ${failed}`);
if (failed > 0) {
  console.error('Проваленные проверки:\n' + failures.join('\n'));
  process.exit(1);
}
