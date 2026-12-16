// Каркасная модель буквы «Ш» (первая буква фамилии Шульдов).
// Плоский контур буквы строится в плоскости XY (обход против часовой стрелки,
// если смотреть с конца оси +Z), затем выдавливается вдоль оси Z на глубину D.
// Готовая модель центрируется: начало координат — центр габаритного параллелепипеда.
// Лицевая грань (ближняя к наблюдателю, который находится на отрицательной полуоси Z)
// расположена при z = −D/2, задняя — при z = +D/2.

export const LETTER_PARAMS = { W: 6, H: 8, t: 1.2, D: 2 };

// W — ширина буквы, H — высота, t — толщина штриха, D — глубина выдавливания.
export function buildLetterSh({ W = 6, H = 8, t = 1.2, D = 2 } = {}) {
  const mid = W / 2;
  const outline = [
    [0, 0],
    [W, 0],
    [W, H],
    [W - t, H],
    [W - t, t],
    [mid + t / 2, t],
    [mid + t / 2, H],
    [mid - t / 2, H],
    [mid - t / 2, t],
    [t, t],
    [t, H],
    [0, H],
  ];

  const cx = W / 2;
  const cy = H / 2;
  const cz = D / 2;
  const n = outline.length;

  const vertices = [];
  for (const [x, y] of outline) vertices.push([x - cx, y - cy, -cz]);
  for (const [x, y] of outline) vertices.push([x - cx, y - cy, cz]);

  const edges = [];
  for (let i = 0; i < n; i++) edges.push([i, (i + 1) % n]);
  for (let i = 0; i < n; i++) edges.push([n + i, n + (i + 1) % n]);
  for (let i = 0; i < n; i++) edges.push([i, n + i]);

  return {
    vertices,
    edges,
    params: { W, H, t, D },
    outlineCount: n,
  };
}
