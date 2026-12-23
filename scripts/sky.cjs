const sharp = require("sharp"),
  w = 3000,
  h = 420,
  data = Buffer.alloc(w * h * 3);
let s = 42;
const rand = () =>
    (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296,
  a = Array.from({ length: 65536 }, rand),
  cl = (x) => Math.min(1, Math.max(0, x)),
  mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * cl(t)),
  n = (x, y) => a[(x + y * 351) & 65535],
  noise = (x, y) => {
    let i = Math.floor(x),
      j = Math.floor(y),
      u = x - i,
      v = y - j;
    return (
      (1 - v) * (n(i, j) * (1 - u) + n(i + 1, j) * u) +
      v * (n(i, j + 1) * (1 - u) + n(i + 1, j + 1) * u) -
      0.5
    );
  };
function f(x, y) {
  let r = 0;
  for (let k = 1; k < 128; k *= 2) r += noise(x * k, y * k) / k ** 0.85;
  return r;
}
for (let x = 0; x < w; x++) {
  let ridges = [0, 1, 2, 3, 4].map(
    (i) =>
      300 +
      34 * i +
      f(x / 180, 40 + i * 5) * 95 -
      120 * Math.exp(-(((x - 2650 - i * 80) / 240) ** 2)) -
      85 * Math.exp(-(((x - 1540 + i * 80) / 280) ** 2)),
  );
  for (let y = 0; y < h; y++) {
    let d = Math.hypot(x - 2170, y - 298),
      r = 216,
      b = Math.exp(-(((x - 2160) / 770) ** 2)),
      v = f(x / 350, y / 90 + x / 650),
      l = b * (y / h + 0.21 + v * 0.26);
    let c = mix([18, 20, 36], [89, 69, 201], l * 1.27);
    c = mix(c, [249, 157, 237], l * l * 0.85);
    c = mix(c, [162, 153, 255], 0.54 * Math.exp(-Math.abs(d - r) / 76));
    if (rand() < 0.002) c = mix(c, [255, 255, 255], rand() * 0.85);
    if (d < r) {
      let t = ((x - 2170) / r) * 0.36 + ((298 - y) / r) * 0.87;
      c = mix(
        [36, 27, 93],
        [150, 125, 255],
        (t - 0.26) * 0.98 + f(x / 70, y / 60) * 0.13,
      );
      c = mix(
        c,
        [255, 229, 255],
        Math.exp((d - r) / 19) * cl(t + 0.15) + 0.85 * Math.exp((d - r) / 3),
      );
      c = mix(c, [255, 177, 246], cl((y - 145) / 190) ** 2);
    }
    for (let i = 0; i < 5; i++)
      if (y > ridges[i]) {
        let q = y - ridges[i];
        c = mix(
          [
            [111, 82, 183],
            [74, 54, 151],
            [51, 38, 113],
            [33, 27, 79],
            [18, 17, 47],
          ][i],
          [218, 167, 250],
          (0.23 + 0.45 * f((x + y * 0.95) / 32, y / 72)) * Math.exp(-q / 35) +
            0.17 * cl(q / 90) * (1 - i / 4),
        );
      }
    c = mix([21, 24, 35], c, cl((x - 400) / 1280));
    let grain = (rand() - 0.5) * 9;
    for (let i = 0; i < 3; i++)
      data[(y * w + x) * 3 + i] = Math.max(0, Math.min(255, c[i] + grain));
  }
}
sharp(data, { raw: { width: w, height: h, channels: 3 } })
  .webp({ quality: 95 })
  .toFile("public/sky.webp");
