import * as T from "three";
const V = T.Vector3;
const {
  sin: s,
  cos: c,
  PI: pi,
  floor,
  min,
  max,
  abs,
  sqrt,
  pow,
  atan2,
  acos,
  exp,
} = Math;
const mix = (a, b, u) => a + (b - a) * u,
  cl = (u) => min(1, max(0, u)),
  step = (a, b, v) => {
    let u = cl((v - a) / (b - a));
    return u * u * (3 - 2 * u);
  },
  pulse = (a, b, d, e, v) => step(a, b, v) * (1 - step(d, e, v)),
  bell = (a, b, t) => exp(-(((t - a) / b) ** 2));
export function island(stage) {
  const {
    S,
    C,
    R,
    sky,
    sun,
    fill,
    hemi,
    time,
    night,
    wind,
    r,
    rand,
    pick,
    group,
    B,
    batch,
    box,
    part,
  } = stage;

  for (let j = 0; j < 94; j++) {
    let x = rand(-76, 65),
      y = rand(5, 23),
      z = rand(-76, -28);
    if (j > 38) {
      x = rand(-45, 45);
      y = rand(-25, -16);
      z = rand(-45, 23);
    }
    for (let i = 0; i < 44; i++) {
      let a = rand(-1, 1),
        h = r() * (1 - a * a) * 3;
      B(
        x + a * 7,
        y + h,
        z + rand(-4, 4),
        rand(1, 4),
        rand(0.5, 1.7),
        rand(1, 3),
        0xfffafa,
      );
    }
  }
  batch("cloud", false).receiveShadow = false;
  for (let i = 0; i < 38; i++) {
    let x = rand(-55, 48),
      z = rand(-51, -24),
      m = rand(0.6, 1.4),
      h = rand(-3, 7);
    for (let j = 0; j < 13; j++)
      B(
        x,
        h - j * m,
        z,
        (3 + j) * m,
        1.05 * m,
        (3 + j) * m,
        j < 2 ? 0x74be89 : 0x6e92a2,
      );
  }
  batch("far", false);
  const balloons = [];
  for (let [x, y, z, m, k] of [
    [-15, 7, -15, 0.8, 0xf65145],
    [5, 6, -14, 0.56, 0xe98317],
    [19, 8, -21, 1.2, 0xf56e49],
    [-3, 11, -23, 0.43, 0x3684bd],
    [-21, 3, -5, 0.55, 0xf85952],
    [14, 3, -11, 0.36, 0xdf424c],
  ]) {
    let g = group(S, x, y, z);
    balloons.push([g, y, x]);
    g.scale.setScalar(m);
    for (let j = -7; j <= 6; j++) {
      let n = Math.round(sqrt(49 - j * j * 0.94) * 0.97);
      for (let i = -n; i <= n; i++)
        for (let l = -n; l <= n; l++)
          if (abs(sqrt(i * i + l * l) - n) < 0.72)
            B(
              i * 0.2,
              j * 0.21,
              l * 0.2,
              0.202,
              0.212,
              0.202,
              j === 2 || j === -3 || j === 3
                ? 0xfff6d6
                : floor((atan2(i, l) + pi) * 2.55) % 2
                  ? k
                  : new T.Color(k).multiplyScalar(0.7),
            );
    }
    B(0, -2.36, 0, 0.74, 0.48, 0.74, 0x75402b);
    B(0, -2.14, 0, 0.82, 0.085, 0.82, 0xecab56);
    for (let i of [-1, 1])
      for (let j of [-1, 1])
        B(0.32 * i, -1.83, 0.32 * j, 0.048, 0.74, 0.048, 0x542941);
    batch("far", false, g);
  }
  let bark = [0x623441, 0x703937, 0x4c3040, 0x8d4434],
    leaf = [0xff95bf, 0xffaac9, 0xffb9d1, 0xea6097, 0xff82b2],
    veg = [0x349850, 0x70be39, 0x559937, 0x94cf3c, 0x76c735],
    grass = [0x94cb3d, 0x64bd34, 0x9fce3a, 0x7cc135, 0x76b73a],
    stone = [0x625065, 0x805d64, 0x5b4851, 0x906351],
    earth = [0x9c583d, 0xb46d47, 0x874638, 0x7d4134];
  function tree(x, y, z, m, detail = 1) {
    let b = (a, h, f, w, t, d, k) =>
      B(x + a * m, y + h * m, z + f * m, w * m, t * m, d * m, k);
    for (let i = 0; i < 13; i++)
      b(
        rand(-0.38, 0.38),
        0.18,
        rand(-0.4, 0.4),
        0.24,
        rand(0.32, 0.85),
        0.23,
        pick(bark),
      );
    for (let j = 0; j < 9; j++)
      b(
        0.08 * floor(j / 3),
        0.185 + j * 0.37,
        0,
        0.61 - 0.021 * j,
        0.38,
        0.58 - 0.018 * j,
        pick(bark),
      );
    for (let l = 0; l < 8; l++) {
      let ang = l * pi * 0.764,
        q = l === 0 ? 0 : rand(1.12, 2.35),
        a = c(ang) * q,
        d = s(ang) * q,
        h = 5.8 - q * 0.98 + rand(-0.38, 0.3);
      for (let i = 1; i <= 8; i++)
        b(
          0.12 + (a * i) / 8,
          1.43 + ((h - 1.43) * i) / 8,
          (d * i) / 8,
          0.48 - i * 0.023,
          0.62,
          0.47 - i * 0.018,
          pick(bark),
        );
      for (let i = 0; i < 144 * detail; i++) {
        let u = rand(-1, 1),
          v = rand(-1, 1),
          w = rand(-1, 1);
        if (u * u + v * v + w * w > 1) continue;
        let size = rand(0.28, 0.72);
        b(
          a + u * 1.62,
          h + v * 1.08,
          d + w * 1.36,
          size,
          size * rand(0.65, 1.16),
          size,
          v > 0.47
            ? pick([0xffd9df, 0xffd0d6, 0xffe8e9])
            : v < -0.54
              ? pick([0xe65e8a, 0xc5427a, 0xef698b])
              : pick(leaf),
        );
        if (i % 6 === 1)
          b(
            a + 1.95 * u,
            h + v * 1.24 - 0.23,
            d + w * 1.7,
            0.187,
            0.17,
            0.2,
            pick(leaf),
          );
      }
      for (let j = 0; j < 16 * detail; j++) {
        let u = rand(-1, 1),
          w = rand(-1, 1);
        for (let i = 0; i < rand(2, 7); i++)
          b(a + u, h - 0.4 - i * 0.18, d + w, 0.159, 0.19, 0.15, pick(leaf));
      }
    }
  }
  for (let [x, z, y, m] of [
    [-21, -15, -1, 1.15],
    [-21, -4, -3, 0.9],
    [-29, 5, 0.8, 1],
    [-9, -20, 2, 1.1],
    [4, -23, -1, 1.2],
    [16, -17, 1, 1.2],
    [24, -9, -3, 1.25],
    [26, 2, -6, 0.84],
  ]) {
    for (let i = -5; i <= 5; i++)
      for (let j = -5; j <= 5; j++) {
        let q = 1 - (i * i + j * j) / 32;
        if (q < 0) continue;
        let h = rand(0.6, 1.3) + 4 * q;
        B(x + i * m, y - 0.3, z + j * m, m, 0.61, m, pick(veg));
        B(x + i * m, y - 0.6 - h / 2, z + j * m, m, h, m, pick(stone));
      }
    tree(x, y, z, m, 0.43);
  }
  batch("tree", false);
  function level(x, z) {
    if (z > -2.4) return 0;
    if (x >= 0 && x < 4 && z > -5) return 0;
    return 0.48 * max(0, floor((-z - 2.25) * 0.88 + 0.54 * s(x * 0.93)));
  }
  function wet(x, z) {
    return x >= 0 && x < 4 && z > -5;
  }
  function inside(x, z) {
    return (x / 12.6) ** 2 + (z / 9.1) ** 2 < 1;
  }
  const grassTiles = [],
    pathTiles = [];
  for (let x = -12.75; x < 13; x += 0.5)
    for (let z = -9.25; z < 9.5; z += 0.5) {
      if (!inside(x, z)) continue;
      let h = level(x, z),
        d = 1 - (x / 12.6) ** 2 - (z / 9.1) ** 2,
        u = h + rand(0.45, 1.2) + 6.4 * d,
        path = z >= -0.75 && z <= 0.75;
      if (wet(x, z)) h = -0.59;
      B(
        x,
        h - 0.16,
        z,
        0.5,
        0.32,
        0.5,
        wet(x, z)
          ? 0x2b95a2
          : path
            ? pick([0xe4ad6b, 0xf2c57c, 0xedbb73, 0xe0a767])
            : pick(grass),
      );
      B(x, h - 0.82, z, 0.5, 1.01, 0.5, pick(earth));
      B(x, h - 1.31 - u / 2, z, 0.5, u, 0.5, pick(stone));
      if (wet(x, z)) continue;
      if (path) pathTiles.push([x, z]);
      else grassTiles.push([x, z, h]);
      if (d < 0.17) {
        for (let j = 0; j < 9; j++)
          B(
            x + rand(-0.22, 0.22),
            h - rand(0.18, 1.25),
            z + 0.205,
            0.18,
            0.18,
            0.156,
            pick([...veg, ...earth]),
          );
        if (r() < 0.36) {
          let len = rand(3, 19);
          for (let j = 0; j < len; j++)
            B(
              x + 0.13 * s(j * 0.7),
              h - 0.14 - j * 0.197,
              z + 0.31,
              rand(0.09, 0.28),
              0.23,
              0.14,
              pick(veg),
            );
        }
      }
    }
  for (let [x, z] of pathTiles) {
    for (let j = 0; j < 11; j++)
      B(
        x + rand(-0.24, 0.24),
        rand(0.001, 0.005),
        z + rand(-0.24, 0.24),
        rand(0.036, 0.17),
        0.004,
        rand(0.04, 0.12),
        pick([0xffd393, 0xd49559, 0xf1ba78, 0xb98246, 0xf98c8b, 0xffc7be]),
      );
    if (abs(z) > 0.63) {
      B(
        x,
        0.013,
        z + Math.sign(z) * rand(0.14, 0.27),
        0.5,
        0.035,
        0.28,
        pick(grass),
      );
    }
  }
  batch("land");
  for (let [x, z, m] of [
    [-10, -3.7, 1.35],
    [-5.3, -4.6, 1.02],
    [-2.6, -6.8, 0.81],
    [6, -6.25, 1.08],
    [10.55, -2.9, 0.91],
    [-9.8, 3.9, 0.84],
    [-5.1, 7.79, 0.63],
    [5.38, 7.54, 0.39],
  ])
    tree(x, level(x, z), z, m);
  batch("tree");
  const flowers = [
    0xff354e, 0xff74b1, 0xffe038, 0xfcfcfe, 0xfffbcc, 0x8f56ff, 0x49bdff,
    0xff8128,
  ];
  for (let [x, z, h] of grassTiles) {
    let near = abs(z) < 3.6;
    for (let i = 0; i < (near ? 14 : 6); i++) {
      let a = x + rand(-0.24, 0.24),
        f = z + rand(-0.24, 0.24),
        q = rand(0.07, 0.235);
      if (abs(f) < 1.08) q *= 0.42;
      B(a, h + q * 0.48, f, 0.042, q, 0.055, pick(veg), rand(-0.34, 0.34));
    }
    if (r() < (near ? 0.64 : 0.47))
      for (let j = 0; j < (near ? 3 : 2); j++) {
        let a = x + rand(-0.23, 0.23),
          f = z + rand(-0.23, 0.23),
          q = rand(0.18, 0.53),
          col = pick(flowers);
        if (abs(f) < 1.24) continue;
        if (f > 1 && f < 2.1) q *= 0.59;
        if (a > 4 && a < 8 && f > 1) q *= 0.61;
        B(a, h + q / 2, f, 0.034, q, 0.033, 0x389043);
        B(a + 0.036, h + q * 0.57, f, 0.108, 0.048, 0.058, pick(veg), 0.69);
        if (j === 0 || r() < 0.48) {
          B(a, h + q, f, 0.182, 0.07, 0.09, col);
          B(a, h + q, f, 0.083, 0.153, 0.079, col);
          B(a, h + q, f, 0.077, 0.086, 0.105, 0xffba12);
        } else {
          B(a, h + q, f, 0.123, 0.143, 0.123, col);
          B(a - 0.043, h + q + 0.069, f, 0.043, 0.038, 0.117, col);
        }
      }
    if (r() < 0.14 && abs(z) > 1.72)
      for (let j = 0; j < 5; j++)
        B(
          x + rand(-0.18, 0.18),
          h + rand(0.03, 0.21) - (x > 4 && x < 8 && z > 0 ? 0.22 : 0),
          z + rand(-0.18, 0.18),
          0.28,
          rand(0.26, 0.49),
          0.25,
          pick(veg),
        );
  }
  batch("grass", false);
  // Split rail fence, lanterns, a mill at the bend
  const oak = 0x944724,
    plank = 0xd18547,
    cream = 0xffdb9a;
  for (let x = -11; x < 11; x += 1.25) {
    if (x > -0.5 && x < 4.1) continue;
    B(x, 0.43, -1.54, 0.15, 0.91, 0.15, oak);
    B(x, 0.91, -1.54, 0.19, 0.088, 0.19, cream);
    if (x < -1 || x >= 4) {
      for (let y of [0.34, 0.69])
        B(x + 0.625, y, -1.56, 1.26, 0.11, 0.092, plank);
    }
  }
  for (let j = 0; j < 16; j++) {
    let x = 0.125 + j * 0.25;
    B(
      x,
      -0.067,
      0,
      0.243,
      0.15,
      2.48 + rand(-0.04, 0.07),
      pick([0xb66237, 0xd68849, 0xc4723c]),
    );
    for (let z of [-0.94, 0.94]) B(x, 0.015, z, 0.042, 0.017, 0.046, 0x58383a);
    for (let i = 0; i < 5; i++)
      B(x + rand(-0.09, 0.09), 0.008, rand(-1, 1), 0.015, 0.004, 0.28, oak);
  }
  for (let z of [-1.05, 1.05]) {
    B(2, -0.19, z, 4.68, 0.19, 0.23, 0x60303a);
    for (let x of [0, 4]) {
      B(x, 0.09, z, 0.21, z > 0 ? 0.64 : 1.62, 0.21, oak);
      B(x, z > 0 ? 0.443 : 0.94, z, 0.239, 0.088, 0.239, cream);
      if (z < 0) {
        B(x, 1.17, z, 0.28, 0.36, 0.28, 0xffcb4e);
        B(x, 1.39, z, 0.41, 0.09, 0.41, 0x234052);
        B(x, 1.46, z, 0.2, 0.09, 0.2, 0x234052);
      }
    }
  }
  for (let i = 0; i < 40; i++)
    B(
      0.05 + 0.1 * i,
      0.8 - 0.26 * s((pi * (i + 0.5)) / 40),
      -1.05,
      0.105,
      0.077,
      0.07,
      0xa8351d,
    );
  for (let i = 0; i < 46; i++) {
    let z = rand(-4.75, 8.5),
      x = pick([-0.02, 4.02]),
      a = rand(0.16, 0.54);
    B(
      x,
      -0.21,
      z,
      a,
      rand(0.33, 0.64),
      a,
      pick([0x718578, 0x86898a, 0x526a6d]),
    );
  }
  for (let x = -10; x < 10; x += 0.3)
    if (inside(x, 8.25) && !wet(x, 8.25))
      B(x, -0.24, 8.23, 0.31, 0.6, 0.54, pick(veg));
  // Alpine red-roofed mill
  batch("land");
  const mill = group(S, -0.68, 1.46, -6.5);
  B(0, 1.55, 0, 2.48, 3.3, 2, 0xffe3b6);
  for (let i of [-1, 1]) {
    B(i * 1.15, 1.55, 1.04, 0.18, 3.32, 0.16, oak);
    for (let j = 0; j < 2; j++) {
      B(i * 0.63, 1.1 + j * 1.38, 1.05, 0.59, 0.81, 0.13, 0x21455a);
      B(i * 0.63, 1.1 + j * 1.38, 1.13, 0.052, 0.83, 0.042, cream);
      B(i * 0.63, 1.1 + j * 1.38, 1.14, 0.6, 0.057, 0.042, cream);
      B(i * 0.63, 0.66 + j * 1.38, 1.15, 0.82, 0.13, 0.25, oak);
    }
  }
  for (let j = 0; j < 9; j++) {
    B(
      0,
      3.22 + j * 0.165,
      0,
      3.38 - 0.34 * j,
      0.18,
      2.84 - 0.24 * j,
      pick([0xdd3e28, 0xc22919, 0xe3461b]),
    );
  }
  B(0, 1.8, 1.05, 2.62, 0.18, 0.18, oak);
  B(1.02, 4.08, -0.49, 0.38, 1.88, 0.39, 0x8a493f);
  batch("land", true, mill);
  const rotor = group(mill, 0, 3.02, 1.75);
  for (let j = 0; j < 4; j++) {
    let blade = group(rotor);
    blade.rotation.z = (j * pi) / 2;
    B(0, 1.32, 0, 0.11, 2.66, 0.13, oak);
    for (let k = 0; k < 8; k++)
      B(
        0.27,
        0.79 + 0.24 * k,
        0,
        0.46,
        0.208,
        0.06,
        k === 6 ? 0xeb4536 : 0xffeaba,
      );
    batch("land", true, blade);
  }
  box(rotor, 0, 0, 0.1, 0.4, 0.4, 0.3, 0x632833);
  // A shallow stream, reflected sky and rippled highlights
  const reflected = new T.WebGLRenderTarget(896, 504, {
    type: T.HalfFloatType,
  });
  const mirror = new T.PerspectiveCamera(),
    reflectionMatrix = new T.Matrix4();
  const water = new T.Mesh(
    new T.PlaneGeometry(4, 13.99),
    new T.ShaderMaterial({
      uniforms: {
        night,
        clock: time,
        reflection: { value: reflected.texture },
        rm: { value: reflectionMatrix },
      },
      vertexShader: `varying vec3 P;void main(){P=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
      fragmentShader: `uniform float night;uniform sampler2D reflection;uniform mat4 rm;uniform float clock;varying vec3 P;
 void main(){
 vec4 rc=rm*vec4(P,1.);
 vec2 st=rc.xy/rc.w*.5+.5;
 vec2 q=P.xz;float t=clock;
 float a=sin(q.y*14.-t*4.+sin(q.x*17.+q.y*3.))*sin(q.x*6.+q.y*18.-t*6.);
 float b=cos(q.y*46.+q.x*4.-t*10.+sin(q.x*7.));
 vec3 ref=texture2D(reflection,st+vec2(a,b)*vec2(.005,.012)).rgb;
 float f=pow(1.-max(0.,normalize(cameraPosition-P).y),3.);
 vec3 col=mix(vec3(.015,.47,.59)+vec3(.03,.18,.18)*a,ref,.28+f*.59);
 col+=vec3(.85,.95,1.)*(smoothstep(.84,1.,a)*smoothstep(.15,.95,b)*3.+.75*smoothstep(1.75,1.98,a+b));
 col+=vec3(.28,.55,.55)*(1.-smoothstep(.0,.19,min(q.x,4.-q.x)+a*.11));
 gl_FragColor=vec4(col*mix(vec3(1.),vec3(.12,.21,.44),night),1.);
 }`,
    }),
  );
  water.rotation.x = -pi / 2;
  water.position.set(2, -0.247, 2);
  S.add(water);
  const streaks = [];
  for (let i = 0; i < 40; i++) {
    let x = 0.05 + i / 10;
    for (let [z, h, y] of [
      [-4.95, 1.73, 1.48],
      [8.98, 14, -0.24],
    ]) {
      let zz = z + rand(0.02, 0.19);
      B(
        x,
        y - h / 2,
        zz,
        0.112,
        h,
        0.27,
        pick([0x40ccec, 0x92f5ff, 0x69e5ff, 0x39c4ea, 0xbbfaff]),
      );
      for (let j = 0; j < (z > 0 ? 5 : 2); j++) {
        let q = box(
          S,
          x,
          0,
          zz + 0.16,
          0.078,
          rand(0.08, 0.63),
          0.06,
          0xe1ffff,
        );
        streaks.push([q, h, y, r(), rand(0.65, 1.28)]);
      }
    }
  }
  batch("falls", false);
  const foam = [];
  for (let i = 0; i < 218; i++) {
    let z = i < 120 ? 9.08 : -4.45,
      x = rand(0.02, 3.98),
      q = box(S, x, 0, z, 0.1, 0.1, 0.1, pick([0x9dfaff, 0xecffff, 0xf6ffff]));
    foam.push([q, x, z, r(), rand(0.03, 0.14)]);
  }

  function update(t, aim) {
    rotor.rotation.z = -0.51 * t;
    for (let [g, y, a] of balloons) {
      g.position.y = y + 0.32 * s(0.84 * t + a);
      g.position.x = a + 5.5 * s(0.085 * t);
    }
    for (let [q, h, y, u, f] of streaks)
      q.position.y = y - ((t * f * 3.4 + u * h) % h);
    for (let [q, x, z, a, d] of foam) {
      let u = (a + t * 1.68) % 1;
      q.position.set(
        x + 0.08 * s(u * 4 + a * 9),
        -0.26 + 0.71 * u * (1 - u) - (z > 0 ? u * u * 1.9 : 0),
        z + u * 0.55,
      );
      q.scale.setScalar(d * (1 - u * 0.87));
    }

    if (water.visible) {
      mirror.copy(C);
      mirror.position.y = -0.494 - C.position.y;
      mirror.up.set(0, -1, 0);
      mirror.lookAt(aim.x, -0.494 - aim.y, aim.z);
      mirror.updateMatrixWorld();
      reflectionMatrix.multiplyMatrices(
        mirror.projectionMatrix,
        mirror.matrixWorldInverse,
      );
      water.visible = false;
      R.clippingPlanes = [new T.Plane(new V(0, 1, 0), 0.237)];
      R.setRenderTarget(reflected);
      R.render(S, mirror);
      water.visible = true;
      R.clippingPlanes = [];
    }
  }
  return {
    update,
    tree,
    level,
    mill,
    rotor,
    water,
    balloons,
    dispose: () => reflected.dispose(),
  };
}
