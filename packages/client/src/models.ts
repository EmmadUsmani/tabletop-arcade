import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Bake each rigid assembly into one vertex-coloured draw call.
export class Model {
  parts: T.BufferGeometry[] = [];
  add(
    g: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    c: string,
    rz = 0,
    rx = 0,
    ry = 0,
  ) {
    const b = g.index ? g.toNonIndexed() : g;
    const p = b.getAttribute("position");
    const colors = new Float32Array(p.count * 3);
    const color = new T.Color(
      c.startsWith("+") ? c.slice(1) : c,
    ).multiplyScalar(c.startsWith("+") ? 2.3 : 1);
    for (let i = 0; i < p.count; i++) color.toArray(colors, i * 3);
    b.setAttribute("color", new T.BufferAttribute(colors, 3));
    b.deleteAttribute("uv");
    b.rotateZ(rz).rotateX(rx).rotateY(ry).translate(x, y, z);
    this.parts.push(b);
    return b;
  }
  ell(
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    d: number,
    c: string,
    r = 0,
    n = 20,
    rx = 0,
    ry = 0,
  ) {
    return this.add(
      new T.SphereGeometry(1, n, Math.max(6, (n * 0.65) | 0)).scale(a, b, d),
      x,
      y,
      z,
      c,
      r,
      rx,
      ry,
    );
  }
  box(
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    d: number,
    c: string,
    bevel = 0,
    r = 0,
    rx = 0,
    ry = 0,
  ) {
    this.add(
      bevel
        ? new RoundedBoxGeometry(a, b, d, 2, bevel)
        : new T.BoxGeometry(a, b, d),
      x,
      y,
      z,
      c,
      r,
      rx,
      ry,
    );
  }
  cyl(
    x: number,
    y: number,
    z: number,
    a: number,
    h: number,
    c: string,
    b = a,
    n = 32,
    r = 0,
    rx = 0,
  ) {
    this.add(new T.CylinderGeometry(a, b, h, n), x, y, z, c, r, rx);
  }
  ring(
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    c: string,
    rx = Math.PI / 2,
  ) {
    this.add(new T.TorusGeometry(a, b, 8, 44), x, y, z, c, 0, rx);
  }
  arc(points: [number, number, number][], w: number, c: string) {
    this.add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))),
        16,
        w,
        7,
        false,
      ),
      0,
      0,
      0,
      c,
    );
  }
  bake() {
    return mergeGeometries(this.parts);
  }
}
const ink = "#291b35",
  milk = "#fff0ce",
  red = "#ef3947",
  gold = "#ffac24";
export const accents = [red, "#17bf99", "#4c97ff"];
export function cat(k: number) {
  const m = new Model();
  const black = k === 1,
    fur = black ? "#353047" : k === 0 ? milk : "#ffa33b",
    patch = black ? "#17172e" : k === 0 ? "#fb7d1b" : "#b64223";
  const scarf = accents[k] ?? red;
  m.ell(0, -0.56, 0, 0.82, 0.56, 0.59, scarf);
  m.ell(0, -0.56, 0.21, 0.67, 0.45, 0.54, black ? "#128078" : "#af2545");
  m.ell(0, -0.57, 0.76, 0.195, 0.196, 0.175, gold);
  m.ring(0, -0.57, 0.76, 0.19, 0.025, "#ffe56a", 0);
  m.ell(0, -0.59, 0.93, 0.04, 0.04, 0.02, ink);
  m.box(0, -0.655, 0.925, 0.024, 0.12, 0.018, ink);
  for (const s of [-1, 1]) {
    const ear = k === 0 && s === 1 ? ink : fur;
    m.cyl(0.72 * s, 0.64, 0, 0.077, 0.92, ear, 0.47, 32, -s * 0.32);
    m.ell(0.866 * s, 1.07, 0, 0.081, 0.083, 0.08, ear);
    m.ell(
      0.74 * s,
      0.73,
      0.228,
      0.18,
      0.315,
      0.055,
      "#ff8285",
      -s * 0.31,
      24,
      0.32,
    );
    m.ell(0.796 * s, -0.64, 0.59, 0.266, 0.21, 0.26, black ? fur : milk);
    for (let j = -1; j <= 1; j++)
      m.ell(
        0.796 * s + j * 0.092,
        -0.68,
        0.824,
        0.044,
        0.074,
        0.032,
        black ? "#514862" : "#ffd49f",
      );
  }
  const head = m.ell(0, 0.13, 0, 1.07, 0.82, 0.786, fur, 0, 104);
  const p = head.getAttribute("position"),
    col = head.getAttribute("color");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      ax = Math.abs(x);
    const f = 1.018 - 0.13 * (y - 0.12);
    p.setX(i, x * f);
    let c = fur;
    if (k === 0 && y > 0.83 - 1.12 * ax + 0.06 * Math.cos(x * 9))
      c = x > 0 ? ink : patch;
    if (k === 2 && y < 0.02 - 0.36 * ax + 0.07 * Math.cos(x * 6)) c = milk;
    if (
      k === 2 &&
      Math.abs(x - Math.round(x / 0.25) * 0.25) < 0.068 &&
      ax < 0.33 &&
      y > 0.51 + ax * 0.45
    )
      c = patch;
    const rgb = new T.Color(c);
    if (k === 0)
      rgb
        .copy(new T.Color(fur))
        .lerp(
          new T.Color(x > 0 ? ink : patch),
          T.MathUtils.smoothstep(
            y - (0.83 - 1.12 * ax + 0.06 * Math.cos(x * 9)),
            -0.074,
            0.074,
          ),
        );
    if (k === 2 && y > 0.23) {
      const stroke = Math.abs(x - Math.round(x / 0.25) * 0.25);
      rgb
        .copy(new T.Color(fur))
        .lerp(
          new T.Color(patch),
          ax > 0.35
            ? 0
            : T.MathUtils.smoothstep(y - 0.48 - ax * 0.49, 0, 0.12) *
                (1 - T.MathUtils.smoothstep(stroke, 0.038, 0.106)),
        );
    }
    col.setXYZ(i, rgb.r, rgb.g, rgb.b);
  }

  for (const s of [-1, 1]) {
    const x = s * 0.42;
    if (k === 0) {
      m.arc(
        [
          [x - 0.127, 0.11, 0.752],
          [x, 0.225, 0.764],
          [x + 0.127, 0.11, 0.752],
        ],
        0.041,
        ink,
      );
    } else {
      m.ell(x, 0.139, 0.733, 0.091, 0.132, 0.053, black ? "#ffca42" : ink);
      m.ell(x - 0.02, 0.192, 0.782, 0.026, 0.031, 0.013, "+#fff7e1");
    }
    if (black) {
      m.ring(x, 0.14, 0.785, 0.262, 0.032, gold, 0);
      m.ell(x, 0.49, 0.66, 0.09, 0.035, 0.036, "#e9ac70", s * 0.31);
    }
    m.ell(
      0.676 * s,
      -0.034,
      0.6,
      0.145,
      0.072,
      0.042,
      black ? "#c95569" : "#ff7980",
      0,
      24,
      0,
      s * 0.55,
    );
    for (const j of [-1, 1])
      m.arc(
        [
          [s * 0.847, 0.015 + j * 0.072, 0.48],
          [s * 1.04, j * 0.114, 0.39],
          [s * 1.21, j * 0.178, 0.33],
        ],
        0.017,
        black ? milk : ink,
      );
    m.arc(
      [
        [0, 0.017, 0.806],
        [s * 0.086, -0.072, 0.798],
        [s * 0.183, -0.011, 0.78],
      ],
      0.022,
      black ? milk : ink,
    );
  }
  if (black)
    m.arc(
      [
        [-0.16, 0.16, 0.788],
        [0, 0.19, 0.83],
        [0.16, 0.16, 0.788],
      ],
      0.029,
      gold,
    );
  m.ell(0, 0.052, 0.799, 0.076, 0.047, 0.032, black ? "#ff9087" : "#aa4041");
  if (k === 0) {
    for (let j = 0; j < 5; j++) {
      const a = j * 1.2566;
      m.ell(
        -0.74 + 0.148 * Math.sin(a),
        0.622 + 0.148 * Math.cos(a),
        0.527,
        0.104,
        0.123,
        0.072,
        red,
        -a,
      );
    }
    m.ell(-0.74, 0.622, 0.615, 0.094, 0.094, 0.05, gold);
  } else if (k === 1) {
    m.cyl(0, 0.904, 0, 0.476, 0.09, "#12665f", 0.552);
    m.ell(0, 1.01, -0.06, 0.477, 0.198, 0.44, scarf);
    m.ell(0, 1.216, -0.06, 0.075, 0.06, 0.075, gold);
  } else {
    for (const [dy, c] of [
      [0, scarf],
      [0.08, milk],
      [-0.08, milk],
    ] as const)
      m.arc(
        [
          [-0.99, 0.49 + dy, 0.22],
          [-0.63, 0.53 + dy, 0.609],
          [0, 0.56 + dy, 0.704],
          [0.63, 0.53 + dy, 0.609],
          [0.99, 0.49 + dy, 0.22],
        ],
        0.053,
        c,
      );
    m.ell(0.92, 0.56, 0.4, 0.137, 0.133, 0.129, scarf);
    for (const s of [-1, 1])
      m.ell(1.09, 0.55 + s * 0.149, 0.27, 0.245, 0.1, 0.08, scarf, s * 0.71);
  }
  return m.bake();
}
export function miniature(k: number) {
  const m = new Model(),
    color = accents[k] ?? red;
  const wood = "#893342";
  for (const [y, r, h, c] of [
    [0.16, 1.94, 0.29, wood],
    [0.31, 1.99, 0.067, gold],
    [0.405, 2, 0.124, color],
    [0.49, 1.95, 0.06, "#ffbb72"],
  ] as const)
    m.cyl(0, y, 0, r, h, c, r - 0.04, 64);
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16;
    m.ell(
      1.97 * Math.sin(a),
      0.398,
      1.97 * Math.cos(a),
      0.035,
      0.034,
      0.035,
      "+#fff4ac",
      0,
      8,
    );
  }
  m.box(0, 0.636, 0.35, 3.49, 0.33, 1.91, "#411d3c", 0.16);
  m.box(0, 0.78, 0.35, 3.55, 0.155, 1.96, gold, 0.077);
  m.box(0, 0.88, 0.35, 3.58, 0.183, 2.01, color, 0.09);
  m.box(
    0,
    0.946,
    0.35,
    3.32,
    0.08,
    1.78,
    k === 2 ? "#cefaff" : k === 0 ? "#8f204a" : "#006e69",
    0.039,
  );
  if (k === 0) {
    for (const s of [-1, 1]) {
      const x = 0.31 * s;
      m.box(x, 1.297, 0.77, 0.768, 1, 0.067, milk, 0.032, -s * 0.26, -0.36);
      const c = s === 1 ? red : ink;
      m.ell(x - 0.082, 1.392, 0.817, 0.115, 0.117, 0.052, c);
      m.ell(x + 0.082, 1.392, 0.817, 0.115, 0.117, 0.052, c);
      m.box(x, 1.318, 0.842, 0.245, 0.245, 0.06, c, 0.025, 0.785, -0.36);
      if (s < 0) m.cyl(x, 1.152, 0.902, 0.026, 0.16, ink, 0.083);
      for (let i = 0; i < (s === 1 ? 4 : 3); i++) {
        m.cyl(
          1.125 * s,
          1.05 + i * 0.102,
          0.733,
          0.271,
          0.099,
          s === 1 ? gold : red,
        );
        m.ring(1.125 * s, 1.1 + i * 0.102, 0.733, 0.186, 0.014, milk);
        for (let j = 0; j < 8; j++)
          m.box(
            1.125 * s + 0.26 * Math.cos(j * 0.785),
            1.05 + i * 0.102,
            0.733 + 0.26 * Math.sin(j * 0.785),
            0.048,
            0.08,
            0.05,
            milk,
          );
      }
    }
  } else if (k === 1) {
    for (const s of [-1, 1])
      for (let i = -1; i <= 1; i++)
        m.cyl(i * 1.54, 0.991, 0.35 + s * 0.75, 0.11, 0.022, ink);
    for (const [i, c] of [red, "#ffac16", ink, "#368fff", milk].entries()) {
      const r = i === 2 ? 0.49 : 0.303,
        x = (i - 2) * 0.621;
      m.ell(x, 1 + r, 0.63 + Math.cos(i * 3) * 0.14, r, r, r, c, 0, 36);
    }
    m.cyl(0, 1.54, 1.23, 0.29, 0.042, milk, 0.29, 40, 0, 1.35);
    for (const s of [-1, 1])
      m.ring(0, 1.54 + s * 0.095, 1.277 - s * 0.019, 0.094, 0.039, ink, -0.21);
    m.cyl(-1.186, 1.61, 0.17, 0.03, 2.55, "#ffc77a", 0.06, 18, 0.34);
  } else {
    m.box(0, 0.99, 0.35, 0.037, 0.01, 1.69, "#259cbd");
    m.ring(0, 1, 0.35, 0.424, 0.018, "#259cbd");
    for (const s of [-1, 1]) {
      const x = s * 0.94,
        z = 0.453 + s * 0.233,
        c = s === 1 ? "#287afa" : red;
      m.cyl(x, 1.1, z, 0.441, 0.208, c, 0.49);
      m.ring(x, 1.094, z, 0.465, 0.019, milk);
      m.cyl(x, 1.25, z, 0.236, 0.304, c, 0.176);
      m.ell(x, 1.391, z, 0.236, 0.125, 0.236, c);
    }
    m.cyl(-0.1, 1.084, 0.93, 0.266, 0.173, ink);
    m.ring(-0.1, 1.098, 0.93, 0.265, 0.015, gold);
  }
  return m.bake();
}
