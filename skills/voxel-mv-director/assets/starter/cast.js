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
export function buildCast(stage, spec) {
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
  // Traveler — positive local Z is forward. Hips carry both IK chains.
  const oak = 0x944724,
    cream = 0xffdb9a;
  const ink = 0x291938,
    skin = spec.skin ?? 0xffbf97,
    blush = 0xf5796e,
    hair = spec.hair ?? 0x6d3032,
    dark = 0x402033,
    shine = 0xa8442a,
    teal = 0x0c7381,
    mint = 0x52c7bd,
    coat = spec.coat ?? 0xffac14,
    ochre = 0xd9610b,
    navy = 0x1d3553,
    white = 0xfff1d3,
    red = spec.scarf ?? 0xe0272d,
    coral = 0xff4d33,
    gold = 0xffcf43;
  const girl = group(),
    body = group(girl),
    neck = group(body, 0, 0.477, 0),
    head = group(neck, 0, 0.363, 0),
    hat = group(head, 0, 0.384, -0.04),
    bag = group(body, 0, 0.258, -0.27);
  let a = part(body);
  a(0, 0.242, 0, 0.489, 0.46, 0.359, coat);
  a(0, 0.138, 0, 0.545, 0.261, 0.403, coat);
  a(0, 0.006, 0, 0.597, 0.127, 0.446, 0xff9214);
  a(0, -0.052, 0, 0.605, 0.035, 0.457, ochre);
  a(0, -0.098, 0, 0.52, 0.067, 0.397, navy);
  a(0, 0.221, 0.208, 0.022, 0.315, 0.025, ochre);
  for (let j = 0; j < 3; j++)
    a(0, 0.109 + j * 0.12, 0.229, 0.048, 0.048, 0.025, 0x763436);
  a(0, 0.456, 0, 0.556, 0.12, 0.438, red);
  a(0, 0.431, 0.195, 0.325, 0.099, 0.121, coral, -0.176);
  const streamers = [];
  for (let i of [-1, 1]) {
    if (spec.bag) a(0.171 * i, 0.27, 0.189, 0.068, 0.305, 0.059, navy);
    if (spec.bag) a(0.171 * i, 0.213, 0.23, 0.071, 0.049, 0.017, gold);
    a(0.17 * i, 0.064, 0.222, 0.14, 0.069, 0.029, 0xffce39, i * 0.19);
    let strip = group(body, i * 0.12, 0.464, -0.22),
      pieces = [];
    for (let j = 0; j < (i > 0 ? 4 : 6); j++) {
      let next = group(strip, 0, 0, j ? -0.131 : 0);
      box(next, 0, 0, -0.066, 0.134, 0.037, 0.147, j === 3 ? 0xffc477 : red);
      pieces.push(next);
      strip = next;
    }
    streamers.push(pieces);
  }
  a = part(bag);
  a(0, 0, -0.117, 0.511, 0.485, 0.262, 0x154459);
  a(0, 0.043, -0.244, 0.458, 0.277, 0.058, teal);
  a(0, -0.125, -0.28, 0.32, 0.139, 0.066, 0x178d92);
  a(0, -0.027, -0.303, 0.068, 0.13, 0.045, 0x9b4020);
  a(0, -0.062, -0.329, 0.073, 0.061, 0.023, gold);
  a(0, 0.257, -0.14, 0.64, 0.142, 0.156, mint);
  for (let i of [-1, 1]) {
    a(0.187 * i, 0.257, -0.14, 0.055, 0.164, 0.182, oak);
    a(0.257 * i, -0.067, -0.122, 0.079, 0.217, 0.165, teal);
  }
  a = part(head);
  a(0, 0.016, 0, 0.775, 0.632, 0.68, skin);
  a(0, -0.31, 0, 0.673, 0.062, 0.62, skin);
  a(0, 0.052, -0.249, 0.923, 0.782, 0.434, dark);
  a(0, 0.282, 0, 0.935, 0.288, 0.811, hair);
  a(0, 0.166, -0.439, 0.813, 0.504, 0.142, hair);
  const eyes = [],
    locks = [],
    limbs = [];
  for (let i = -4; i <= 4; i++) {
    let q = [0.27, 0.17, 0.23, 0.13, 0.17, 0.23, 0.19, 0.15, 0.29][i + 4];
    a(
      i * 0.097,
      0.307 - q / 2,
      0.386 - abs(i) * 0.005,
      0.099,
      q,
      0.088,
      i % 3 === 0 ? 0x87322b : hair,
    );
    a(
      i * 0.097,
      0.258,
      0.434 - abs(i) * 0.005,
      0.095,
      0.041,
      0.012,
      i % 3 === 0 ? 0xba512c : shine,
    );
    a(
      i * 0.093,
      -0.073,
      -0.47,
      0.094,
      0.68 + 0.08 * c(i * 3),
      0.089,
      i % 2 === 0 ? hair : 0x562330,
    );
  }
  for (let i of [-1, 1]) {
    a(i * 0.397, -0.014, 0.069, 0.136, 0.571, 0.564, hair);
    a(i * 0.351, -0.058, 0.345, 0.083, 0.396, 0.068, 0x7c2c23);
    a(i * 0.383, 0.017, 0.346, 0.056, 0.242, 0.087, shine);
    a(i * 0.448, -0.124, 0.081, 0.06, 0.137, 0.115, skin);
    a(i * 0.459, -0.193, 0.097, 0.046, 0.048, 0.054, gold);
    a(i * 0.255, -0.16, 0.35, 0.107, 0.054, 0.025, blush);
    a(i * 0.223, -0.166, 0.369, 0.017, 0.034, 0.01, 0xffb79a);
    a(i * 0.269, -0.166, 0.369, 0.017, 0.034, 0.01, 0xffb79a);
    let eye = group(head, i * 0.188, -0.042, 0.354),
      open = group(eye),
      closed = group(eye);
    let e = part(open);
    e(0, 0, 0, 0.122, 0.149, 0.034, ink);
    e(0, -0.049, 0.017, 0.081, 0.048, 0.012, 0x98402d);
    e(-0.018, 0.031, 0.021, 0.043, 0.043, 0.012, 0xfff7f1);
    e(-0.009, -0.047, 0.028, 0.022, 0.016, 0.01, 0xffbb5e);
    e(0.015 * i, 0.077, 0.002, 0.151, 0.027, 0.033, ink);
    e(0.089 * i, 0.098, 0, 0.031, 0.028, 0.028, ink);
    box(closed, 0, 0, 0, 0.102, 0.032, 0.029, ink);
    for (let j of [-1, 1])
      box(closed, j * 0.059, -0.024, 0, 0.04, 0.029, 0.029, ink, -0.52 * j);
    let brow = a(i * 0.186, 0.094, 0.357, 0.106, 0.024, 0.025, 0x733032);
    eyes.push({ open, closed, brow, eye, i });
    let lock = group(head, i * 0.409, -0.153, -0.31),
      curl = group(lock, 0, -0.27, 0);
    box(lock, 0, -0.116, 0, 0.177, 0.29, 0.22, hair);
    box(lock, 0, -0.157, 0, 0.191, 0.073, 0.237, red);
    box(curl, 0, -0.062, 0, 0.157, 0.198, 0.181, shine);
    box(curl, 0, -0.186, 0, 0.127, 0.101, 0.13, hair);
    locks.push({ lock, curl, i });
    let thigh = group(girl, i * 0.134, 0, 0),
      shin = group(thigh, 0, -0.25, 0),
      shoe = group(shin, 0, -0.25, 0);
    box(thigh, 0, -0.116, 0, 0.179, 0.286, 0.192, navy);
    box(shin, 0, -0.096, 0, 0.154, 0.213, 0.153, white);
    box(shin, 0, -0.075, 0, 0.157, 0.038, 0.16, red);
    box(shoe, 0, 0.012, 0, 0.19, 0.174, 0.197, red);
    box(shoe, 0, -0.026, 0.068, 0.199, 0.102, 0.294, coral);
    box(shoe, 0, -0.091, 0.052, 0.215, 0.058, 0.327, 0x4d2d36);
    box(shoe, 0, -0.064, 0.057, 0.22, 0.035, 0.329, white);
    box(shoe, 0, 0.028, 0.129, 0.168, 0.021, 0.041, white);
    let upper = group(body, i * 0.313, 0.374, 0),
      lower = group(upper, 0, -0.225, 0),
      hand = group(lower, 0, -0.203, 0);
    box(upper, 0, -0.097, 0, 0.176, 0.277, 0.196, coat);
    box(lower, 0, -0.075, 0, 0.188, 0.216, 0.202, coat);
    box(lower, 0, -0.136, 0, 0.19, 0.051, 0.207, ochre);
    box(lower, 0, -0.167, 0, 0.19, 0.027, 0.208, cream);
    box(hand, 0, -0.049, 0, 0.135, 0.145, 0.143, skin);
    box(hand, -i * 0.061, -0.035, 0.032, 0.068, 0.073, 0.102, skin);
    limbs.push({ i, thigh, shin, shoe, upper, lower, hand });
  }
  let mouth = group(head, 0, -0.192, 0.35),
    mo = part(mouth);
  mo(0, 0, 0, 0.104, 0.064, 0.024, 0x722234);
  mo(0, -0.021, 0.017, 0.074, 0.029, 0.014, 0xff7059);
  for (let i of [-1, 1]) mo(i * 0.059, 0.022, 0, 0.033, 0.027, 0.023, 0x722234);
  a = part(hat);
  a(0, 0, 0, 1.21, 0.074, 0.963, 0xffb127);
  a(0, 0, 0, 0.965, 0.077, 1.179, 0xffb127);
  a(0, 0.052, 0, 1.054, 0.051, 0.989, gold);
  a(0, 0.158, 0, 0.856, 0.24, 0.831, coat);
  a(0, 0.275, 0, 0.731, 0.061, 0.712, gold);
  a(0, 0.131, 0, 0.878, 0.094, 0.851, red);
  a(0, 0.182, 0, 0.878, 0.023, 0.849, coral);
  for (let j = 0; j < 5; j++)
    a(
      -0.347 + 0.079 * s(j * 1.257),
      0.156 + 0.079 * c(j * 1.257),
      0.456,
      0.082,
      0.081,
      0.038,
      white,
    );
  a(-0.347, 0.156, 0.482, 0.083, 0.083, 0.042, 0xf57913);
  for (let i = -4; i <= 4; i++)
    a(0.1 * i, 0.018, 0.596, 0.068, 0.017, 0.012, 0xffdb77);
  // Fox cub
  const fox = group(),
    back = group(fox),
    snout = group(back, 0, 0.193, 0.269),
    tail = group(back, 0, 0.041, -0.304),
    tip = group(tail, 0, 0, -0.421);
  const orange = spec.fur ?? 0xff640e,
    foxred = 0xd73f0d,
    snow = 0xffefd4,
    boot = 0x572431;
  a = part(back);
  a(0, 0, 0, 0.393, 0.345, 0.74, orange);
  a(0, -0.117, 0.053, 0.349, 0.149, 0.555, snow);
  a(0, 0.139, -0.05, 0.334, 0.124, 0.548, 0xff841d);
  a(0, 0.075, 0.268, 0.419, 0.245, 0.24, teal);
  a(0, 0.022, 0.414, 0.088, 0.088, 0.055, gold);
  a = part(snout);
  a(0, 0.059, 0.058, 0.59, 0.436, 0.488, orange);
  a(0, 0.252, 0.038, 0.47, 0.101, 0.428, 0xff841c);
  a(0, -0.104, 0.111, 0.612, 0.16, 0.412, snow);
  a(0, -0.068, 0.317, 0.284, 0.149, 0.174, snow);
  a(0, -0.021, 0.416, 0.107, 0.078, 0.052, ink);
  a(0, -0.139, 0.405, 0.094, 0.052, 0.027, boot);
  let tongue = a(0, -0.168, 0.423, 0.071, 0.079, 0.029, 0xff6c76);
  const ears = [],
    paws = [],
    feyes = [];
  for (let i of [-1, 1]) {
    a(0.296 * i, -0.053, 0.189, 0.093, 0.128, 0.211, snow);
    a(0.243 * i, 0.005, 0.285, 0.112, 0.071, 0.055, snow);
    let ear = group(snout, 0.194 * i, 0.243, 0.029);
    box(ear, 0, 0.079, 0, 0.17, 0.218, 0.127, orange);
    box(ear, i * 0.023, 0.201, 0, 0.118, 0.113, 0.126, boot);
    box(ear, -i * 0.009, 0.069, 0.068, 0.084, 0.135, 0.018, 0xff9a84);
    box(ear, i * 0.034, 0.272, 0, 0.07, 0.053, 0.102, boot);
    ears.push({ ear, i });
    let eye = group(snout, 0.164 * i, 0.074, 0.312);
    box(eye, 0, 0, 0, 0.062, 0.091, 0.026, ink);
    box(eye, -0.012, 0.018, 0.014, 0.023, 0.023, 0.012, white);
    a(i * 0.17, 0.168, 0.312, 0.075, 0.023, 0.021, white, -0.27 * i);
    feyes.push(eye);
    for (let j of [-1, 1]) {
      let leg = group(back, 0.126 * i, -0.035, j * 0.239),
        paw = group(leg, 0, -0.154, 0);
      box(leg, 0, -0.064, 0, 0.128, 0.178, 0.159, foxred);
      box(paw, 0, -0.052, 0, 0.122, 0.165, 0.126, boot);
      box(paw, 0, -0.127, 0.018, 0.131, 0.071, 0.167, j > 0 ? snow : boot);
      paws.push({ leg, paw, i, j });
    }
  }
  box(tail, 0, 0, -0.213, 0.215, 0.225, 0.442, orange);
  box(tail, 0, 0.032, -0.309, 0.281, 0.291, 0.327, 0xff7512);
  box(tip, 0, 0.039, -0.098, 0.263, 0.268, 0.236, white);
  box(tip, 0, 0.054, -0.247, 0.195, 0.197, 0.122, white);
  box(tip, 0, 0.055, -0.338, 0.116, 0.131, 0.088, white);
  function shade(w, d) {
    const q = new T.Mesh(
      new T.PlaneGeometry(w, d),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { strength: { value: 0.6 } },
        vertexShader:
          "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "varying vec2 v;uniform float strength;void main(){gl_FragColor=vec4(.054,.011,.037,strength*pow(max(0.,1.-4.*dot(v-.5,v-.5)),2.35));}",
      }),
    );
    q.rotation.x = -pi / 2;
    S.add(q);
    return q;
  }
  let gshadow = shade(1.4, 0.83),
    fshadow = shade(1.46, 0.68);
  const butterfly = group(),
    wings = [];
  for (let i of [-1, 1]) {
    let w = group(butterfly);
    wings.push([w, i]);
    box(w, i * 0.075, 0.046, 0, 0.125, 0.104, 0.029, 0x072d64, 0.29 * i);
    box(w, i * 0.091, 0.086, 0, 0.104, 0.082, 0.027, 0x1160ca);
    box(w, i * 0.087, 0.077, 0.019, 0.072, 0.069, 0.014, 0x2feaff);
    box(w, i * 0.121, 0.106, 0.024, 0.022, 0.024, 0.019, white);
    box(w, i * 0.057, -0.039, 0, 0.08, 0.076, 0.027, 0x0872c9);
    box(w, i * 0.047, -0.033, 0.02, 0.056, 0.048, 0.016, 0x4beeff);
  }
  box(butterfly, 0, 0, 0, 0.029, 0.12, 0.033, ink);
  const pinks = [],
    sparks = [];
  for (let j = 0; j < (spec.petals === false ? 0 : 560); j++) {
    let q = box(
      S,
      0,
      0,
      0,
      rand(0.049, 0.119),
      0.014,
      rand(0.034, 0.071),
      pick([0xffa4c1, 0xffb1c2, 0xff799e, 0xffefd8]),
    );
    q.castShadow = q.receiveShadow = false;
    pinks.push([q, rand(-14, 13), r() * 7, rand(-6, 5.4), rand(0.36, 0.91)]);
  }
  for (let j = 0; j < (spec.sparks === false ? 0 : 280); j++) {
    let q = new T.Sprite(
      new T.SpriteMaterial({
        color: new T.Color(3, 1.9, 0.22),
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    S.add(q);
    sparks.push([q, rand(-12, 12), rand(0.18, 3), rand(-4, 3.3)]);
  }
  function jump(t, a, b) {
    let u = cl((t - a) / (b - a));
    return 4 * u * (1 - u);
  }
  girl.visible = gshadow.visible = spec.traveler;
  fox.visible = fshadow.visible = spec.animal;
  butterfly.visible = spec.butterfly;
  bag.visible = spec.bag;
  hat.visible = spec.hat;
  function perform({ t, x, shot, progress, seconds, beat, env }) {
    const chase = shot.action === "chase",
      wave = shot.action === "wave",
      walking = shot.action === "walk";
    const running = shot.action === "run" || walking;
    const stroll = walking ? 0.54 : 1;
    const eventJump = shot.action === "jump" ? jump(progress, 0.2, 0.81) : 0;
    const pose = chase ? t : seconds;
    if (!chase) t = 0;

    const k = chase ? 1 - step(7.78, 8.95, t) : Number(running),
      stop = 1 - k,
      close = chase ? step(8.35, 9.22, t) : 1,
      meet = chase
        ? pulse(8.82, 9.68, 10.44, 11.32, t)
        : shot.action === "look"
          ? pulse(0, 0.3, 0.76, 1, progress)
          : 0,
      look = chase
        ? step(10.61, 11.62, t)
        : wave
          ? pulse(0, 0.24, 0.8, 1, progress)
          : 0;
    const J = chase ? jump(t, 5.34, 6.1) : eventJump,
      squash =
        (shot.action === "jump"
          ? 0.094 * (bell(0.166, 0.069, progress) + bell(0.84, 0.052, progress))
          : 0) +
        0.117 * bell(5.26, 0.113, t) +
        0.126 * bell(6.17, 0.094, t) +
        0.068 * bell(8.88, 0.16, t),
      jm = chase ? pulse(5.26, 5.54, 5.89, 6.21, t) : eventJump;
    const heading = !chase && shot.path[1] < shot.path[0] ? -1 : 1;
    let phase = (heading * x + 9.5) / 1.15 + 0.14,
      theta = phase * 2 * pi;
    let hip =
      0.58 -
      0.046 * stroll * k * c(2 * theta) -
      squash -
      0.084 * meet +
      0.01 * s(4 * pose);
    const height = hip + 0.503 * J;
    girl.position.set(x, height, -0.14 + 0.055 * s(t * 2.71));
    girl.rotation.y = 1.52 - 0.91 * stop + 0.092 * s(2 * t) * k - 0.24 * look;
    body.rotation.order = "YXZ";
    body.rotation.set(
      0.153 * k + 0.217 * meet - 0.075 * look - 0.115 * J + squash,
      0.163 * k * s(theta - 0.43) - 0.18 * k + 0.13 * meet,
      0.047 * k * c(theta) + 0.054 * meet,
    );
    neck.rotation.order = "YXZ";
    neck.rotation.set(
      -0.225 * k +
        0.039 * k * s(2 * theta - 0.35) +
        0.236 * meet -
        0.24 * look -
        0.11 * J +
        0.117 * bell(3, 0.41, t),
      -0.46 * k -
        0.21 * s(t * 2.16) * k +
        0.31 * meet +
        0.07 * look -
        0.28 * bell(7.39, 0.5, t),
      0.046 * s(5 * t) + 0.135 * meet - 0.15 * look,
    );
    bag.rotation.x = 0.119 * c(2 * theta - 0.8) * k + 0.26 * J;
    bag.position.y = 0.258 + 0.032 * k * s(2 * theta - 0.9);
    hat.rotation.x = 0.048 * s(2 * theta - 1.1) * k + 0.045 * meet - 0.038;
    hat.rotation.z = 0.039 + 0.02 * s(3 * t);
    for (let { lock, curl, i } of locks) {
      lock.rotation.x =
        -0.24 - 0.45 * k + 0.161 * k * s(theta * 2 + i * 0.4) - 0.41 * J;
      lock.rotation.z = i * (0.155 + 0.105 * s(6 * t) + 0.18 * J);
      curl.rotation.x = 0.17 * s(7 * t + i) - 0.21 * k;
    }
    for (let i = 0; i < 2; i++)
      streamers[i].forEach((q, j) => {
        q.rotation.x =
          (j === 0 ? -0.098 - 0.79 * stop + 0.2 * J : 0) +
          0.119 * s(9 * pose - j * 1.3 + i) * (0.48 + k);
        q.rotation.y = 0.061 * s(pose * 7 - j + i) + 0.043 * (i * 2 - 1);
      });
    let happy =
      (wave ? look : 0) +
      eventJump +
      bell(5.73, 0.23, t) +
      pulse(9.84, 10.03, 10.49, 10.7, t) +
      bell(12.24, 0.26, t);
    const blink = max(
      bell(1.2, 0.056, pose % 3.23),
      ...[0.72, 2.48, 4.21, 6.22, 8.91, 11.26].map((a) => bell(a, 0.064, t)),
    );
    for (let { open, closed, brow, eye, i } of eyes) {
      open.visible = happy < 0.5;
      closed.visible = !open.visible;
      open.scale.y = max(0.085, 1 - blink);
      eye.position.x = i * 0.188 + 0.017 * meet - 0.018 * look;
      brow.position.y = 0.09 + 0.035 * (J + meet) + 0.012 * s(t * 4);
      brow.rotation.z = i * (0.16 * happy - 0.21);
    }
    mouth.scale.set(
      0.87 + 0.24 * happy - 0.35 * meet,
      0.61 + 0.34 * happy + 0.59 * meet + 0.23 * s(6 * t) * k + 0.27 * J,
      1,
    );
    for (let { i, thigh, shin, shoe, upper, lower, hand } of limbs) {
      let p = (phase + (i > 0 ? 0.5 : 0) + 0.15) % 1;
      // Stance advances backwards by travel distance, swing bends the knee.
      let f = cl((p - 0.3) / 0.7),
        z =
          p < 0.3
            ? 0.1725 - p * 1.15
            : -0.1725 + 0.345 * step(0.1, 0.91, f) - 0.177 * s(2 * pi * f);
      let lift = 0.23 * pow(max(0, s(pi * f)), 1.45) * (1.31 - 0.91 * f);
      z = mix(i * 0.064, z, k);
      lift *= k * stroll;
      z = mix(z, i * 0.315, jm);
      lift = mix(lift, i > 0 ? 0.175 : 0.258, jm);
      let dz = hip - 0.121 - lift,
        reach = min(0.5, sqrt(z * z + dz * dz)),
        bend = acos(reach / 0.5);
      thigh.rotation.x = -atan2(z, dz) - bend;
      shin.rotation.x = 2 * bend;
      shoe.rotation.x =
        -(thigh.rotation.x + shin.rotation.x) +
        0.64 * lift * 3 * max(0, 1 - 1.8 * f) +
        jm * (i < 0 ? 0.72 : -0.19);
      upper.rotation.order = "ZXY";
      upper.rotation.z =
        i *
        (0.14 +
          0.048 * s(2 * theta) * k +
          jm * 1.17 +
          look * (i < 0 ? 1.85 + 0.22 * s(10 * pose) : 0.27));
      upper.rotation.x =
        k * (0.44 + i * 0.85 * stroll * s(theta + 0.45)) -
        (i < 0 ? 0.46 : 0.18) * meet -
        0.27 * look -
        jm * 0.47;
      lower.rotation.x =
        -0.11 -
        0.99 * k +
        0.23 * k * s(theta - 0.5) * i +
        0.58 * jm -
        (i < 0 ? 0.75 : 0.25) * meet -
        (i > 0 ? 0.37 : 0.28) * look;
      hand.rotation.z = 0.14 * s(8 * t + i);
    }
    // Suspended gallop, anticipation, landing and head turn.
    let g = 2 * pi * 2.32 * pose,
      skip = jump(t, 4.98, 5.62),
      hop = jump(t, 8.18, 8.96);
    let crouch =
      0.077 * bell(8.12, 0.087, t) +
      0.093 * bell(9.025, 0.091, t) +
      0.075 * bell(5.7, 0.086, t);
    let y =
      0.339 +
      0.145 * k * pow(0.5 - 0.5 * c(g), 1.49) +
      0.66 * skip +
      0.79 * hop -
      crouch;
    let gap = 1.58 + 0.108 * s(3.15 * t) * k + 0.31 * skip - 0.094 * meet;
    fox.position.set(
      x + heading * gap,
      y,
      0.376 + 0.105 * s(3 * t) * k - 0.15 * close,
    );
    fox.rotation.y =
      1.32 - 2.36 * step(8.19, 8.94, t) + 0.119 * s(3 * t) * k + 0.56 * look;
    back.rotation.x =
      0.147 * k * s(g - 0.5) -
      0.266 * s(2 * pi * cl((t - 8.18) / 0.78)) -
      0.23 * s(2 * pi * cl((t - 4.98) / 0.64)) +
      0.092 * meet;
    snout.rotation.order = "YXZ";
    snout.rotation.set(
      -0.13 -
        0.064 * s(g) * k -
        0.416 * meet +
        0.183 * bell(10.45, 0.095, t) -
        0.115 * bell(10.63, 0.095, t) -
        0.43 * look -
        0.25 * skip,
      -0.51 * k + 0.197 * close + 0.25 * look - 0.33 * bell(2.7, 0.54, t),
      0.155 * s(4 * pose) + 0.15 * meet,
    );
    tongue.scale.y = 0.027 * (1 + 0.45 * s(15 * t)) + 0.057 * k;
    for (let { ear, i } of ears)
      ear.rotation.z =
        -i *
        (0.089 +
          0.176 * k +
          0.091 * s(pose * 9 + i) +
          0.49 * bell(9.66 + i * 0.175, 0.072, t));
    for (let eye of feyes)
      eye.scale.y =
        1 -
        0.92 *
          max(bell(3.45, 0.08, t), bell(8.98, 0.1, t), bell(10.06, 0.18, t));
    tail.rotation.y = 0.425 * s(8 * pose) * (0.66 + stop);
    tail.rotation.x = 0.51 + 0.27 * s(pose * 6) + 0.23 * stop + 0.296 * hop;
    tip.rotation.x = 0.3 * s(t * 7 - 0.46);
    for (let { leg, paw, i, j } of paws) {
      let u = g + 0.45 * i;
      leg.rotation.x =
        k * (0.95 * s(u) * j - 0.15 * j) - 0.81 * (skip + hop) * j;
      paw.rotation.x = k * (0.46 + 0.38 * c(u)) * j + 0.31 * hop;
      let floorY =
        0.013 + (fox.position.x > 0 && fox.position.x < 4 ? 0.009 : 0);
      leg.position.y = -0.035;
      let contact = paw.localToWorld(new V(0, -0.163, 0)).y;
      let dy = max(0, floorY - contact);
      leg.position.y += dy;
      if (hop + skip === 0 && dy === 0)
        leg.position.y -= min(0.055, (contact - floorY) * (0.68 + 0.3 * c(g)));
    }
    gshadow.position.set(x, 0.024, girl.position.z);
    fshadow.position.set(fox.position.x, 0.024, fox.position.z);
    gshadow.material.uniforms.strength.value = 0.78 - 0.51 * J;
    fshadow.material.uniforms.strength.value =
      0.77 - 0.45 * (skip + hop) - 0.16 * k * (1 - c(g));
    let perch = pulse(8.8, 9.58, 10.48, 11.34, t);
    neck.rotation.x += beat * 0.073;
    if (!chase) {
      girl.rotation.y = shot.yaw ?? (running ? heading * 1.42 : 0.36);
      fox.rotation.y = shot.yaw ?? (running ? heading * 1.24 : -0.65);
      fox.position.z = 0.22;
      fshadow.position.z = 0.22;
      snout.rotation.z += 0.12 * s(4 * pose);
    }
    const nose = snout.localToWorld(new V(0, 0.114, 0.463));
    butterfly.position.set(
      mix(x + 2.06 + 0.39 * s(t * 3.35) - look * 2.06, nose.x, perch),
      mix(
        1.48 +
          0.254 * s(t * 4.53) +
          0.64 * skip +
          0.54 * hop +
          look * (0.86 + max(0, t - 11) * 1.2),
        nose.y,
        perch,
      ),
      mix(0.58 + 0.34 * c(t * 3), nose.z, perch),
    );
    butterfly.rotation.set(0.31 * s(t * 7), 0.52 * s(3.5 * t), 0.45 * c(3 * t));
    for (let [w, i] of wings)
      w.rotation.y = i * (0.64 + 0.7 * s(39 * pose - 20 * perch));
    if (!chase)
      butterfly.position.set(
        x + 0.85 + 0.65 * s(3 * pose),
        1.34 + 0.23 * c(5 * pose),
        0.36,
      );
    t = seconds;
    for (let [q, a, y, z, d] of pinks) {
      let h = (((y - t * d) % 7) + 7) % 7;
      q.position.set(
        a + env.wind * (1.07 * s(y + t * 1.63) + 2.3 * s(t * 0.17)),
        h,
        z + 0.63 * s(t + y),
      );
      q.rotation.set(t * d * 5 + z, t * 2 + y, a + t * 3);
      q.visible = env.snow < 0.28 && q.position.distanceTo(C.position) > 1.12;
    }
    for (let [q, a, y, z] of sparks) {
      q.position.set(a + 0.46 * s(1.5 * t + z), y + 0.29 * s(3 * t + a), z);
      q.material.opacity =
        (0.62 + 0.43 * beat) * pow(0.5 + 0.5 * s(t * 3 + a * 2), 4);
      q.scale.setScalar(0.021 + 0.014 * s(a));
    }
  }

  return {
    perform,
    girl,
    body,
    head,
    neck,
    hat,
    bag,
    limbs,
    eyes,
    locks,
    mouth,
    streamers,
    fox,
    paws,
    ears,
    back,
    snout,
    tail,
    tip,
    butterfly,
    wings,
    shadows: [gshadow, fshadow],
  };
}
