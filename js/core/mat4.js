// Матрицы 4×4 в однородных координатах. Соглашение: вектор-столбец, p' = M·p.
// Матрица хранится как массив строк: m[row][col]. Правая система координат,
// углы задаются в градусах, положительный угол — по правилу правой руки.

export function identity() {
  return [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 1, 0],
    [0, 0, 0, 1],
  ];
}

export function multiply(A, B) {
  const C = [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += A[i][k] * B[k][j];
      C[i][j] = s;
    }
  }
  return C;
}

export function chain(...matrices) {
  return matrices.reduce((acc, m) => multiply(acc, m));
}

const rad = (deg) => (deg * Math.PI) / 180;

export function translation(tx, ty, tz) {
  return [
    [1, 0, 0, tx],
    [0, 1, 0, ty],
    [0, 0, 1, tz],
    [0, 0, 0, 1],
  ];
}

export function scaling(sx, sy, sz) {
  return [
    [sx, 0, 0, 0],
    [0, sy, 0, 0],
    [0, 0, sz, 0],
    [0, 0, 0, 1],
  ];
}

export function rotationX(deg) {
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  return [
    [1, 0, 0, 0],
    [0, c, -s, 0],
    [0, s, c, 0],
    [0, 0, 0, 1],
  ];
}

export function rotationY(deg) {
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  return [
    [c, 0, s, 0],
    [0, 1, 0, 0],
    [-s, 0, c, 0],
    [0, 0, 0, 1],
  ];
}

export function rotationZ(deg) {
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  return [
    [c, -s, 0, 0],
    [s, c, 0, 0],
    [0, 0, 1, 0],
    [0, 0, 0, 1],
  ];
}

// Вращение вокруг произвольной оси, проходящей через начало координат.
// Направление (ux, uy, uz) может быть ненормированным — нормируется внутри.
// Каноническая матрица (c = cos, s = sin, t = 1 − c), эквивалент формуле Родрига.
export function rotationAxis(ux, uy, uz, deg) {
  const len = Math.hypot(ux, uy, uz);
  if (len === 0) return identity();
  const x = ux / len;
  const y = uy / len;
  const z = uz / len;
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  const t = 1 - c;
  return [
    [t * x * x + c, t * x * y - s * z, t * x * z + s * y, 0],
    [t * x * y + s * z, t * y * y + c, t * y * z - s * x, 0],
    [t * x * z - s * y, t * y * z + s * x, t * z * z + c, 0],
    [0, 0, 0, 1],
  ];
}

// Вращение вокруг оси, проходящей через произвольную точку (px, py, pz):
// T(p) · R(u, θ) · T(−p).
export function rotationAxisThroughPoint(px, py, pz, ux, uy, uz, deg) {
  return chain(
    translation(px, py, pz),
    rotationAxis(ux, uy, uz, deg),
    translation(-px, -py, -pz),
  );
}

// Применение аффинной матрицы к точке (неявно w = 1, деление не требуется).
export function applyPoint(M, p) {
  const [x, y, z] = p;
  return [
    M[0][0] * x + M[0][1] * y + M[0][2] * z + M[0][3],
    M[1][0] * x + M[1][1] * y + M[1][2] * z + M[1][3],
    M[2][0] * x + M[2][1] * y + M[2][2] * z + M[2][3],
  ];
}

// Применение произвольной матрицы (в т. ч. проекции) к точке.
// Возвращает [x, y, z, w]: перспективное деление выполняет вызывающий код.
export function applyHomogeneous(M, p) {
  const [x, y, z] = p;
  return [
    M[0][0] * x + M[0][1] * y + M[0][2] * z + M[0][3],
    M[1][0] * x + M[1][1] * y + M[1][2] * z + M[1][3],
    M[2][0] * x + M[2][1] * y + M[2][2] * z + M[2][3],
    M[3][0] * x + M[3][1] * y + M[3][2] * z + M[3][3],
  ];
}

// Ортографическая (параллельная) проекция на плоскость z = 0: z отбрасывается.
export function orthoProjection() {
  return [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 1],
  ];
}

// Центральная (перспективная) проекция: наблюдатель в точке (0, 0, −d),
// картинная плоскость z = 0. После деления на w: x' = x·d/(z + d), y' = y·d/(z + d).
export function perspectiveProjection(d) {
  return [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 1 / d, 1],
  ];
}

export function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function norm(v) {
  const len = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / len, v[1] / len, v[2] / len];
}

export function det3(M) {
  return (
    M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) -
    M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) +
    M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0])
  );
}
