import * as T from "three";
export function stage(canvas, plan) {
  const S = new T.Scene(),
    C = new T.PerspectiveCamera(36, 16 / 9, 0.08, 210);
  const R = new T.WebGLRenderer({
    canvas,
    antialias: false,
    preserveDrawingBuffer: true,
  });
  R.debug.onShaderError = (gl, program, vs, fs) => {
    throw Error(
      [
        gl.getProgramInfoLog(program),
        gl.getShaderInfoLog(vs),
        gl.getShaderInfoLog(fs),
      ].join(" "),
    );
  };
  R.shadowMap.enabled = true;
  R.shadowMap.type = T.PCFSoftShadowMap;
  let seed = plan.seed;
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
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    rand = (a, b) => a + (b - a) * r(),
    pick = (a) => a[floor(r() * a.length)],
    mix = (a, b, u) => a + (b - a) * u,
    cl = (u) => min(1, max(0, u)),
    step = (a, b, v) => {
      let u = cl((v - a) / (b - a));
      return u * u * (3 - 2 * u);
    },
    pulse = (a, b, d, e, v) => step(a, b, v) * (1 - step(d, e, v)),
    bell = (a, b, t) => exp(-(((t - a) / b) ** 2)),
    time = { value: 0 },
    night = { value: 0 },
    wind = { value: 1 };
  function group(parent = S, x = 0, y = 0, z = 0) {
    let g = new T.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }
  S.fog = new T.FogExp2(0xb4e6fa, 0.029);
  let sun = new T.DirectionalLight(0xfff0c9, 3.69);
  sun.position.set(-9, 14, -7);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -17,
    right: 17,
    top: 14,
    bottom: -14,
    near: 0.1,
    far: 43,
  });
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.00012;
  sun.shadow.normalBias = 0.016;
  const fill = new T.DirectionalLight(0xffefd4, 1.0);
  fill.position.set(7, 7, 4);
  const hemi = new T.HemisphereLight(0xcadfff, 0xffb2a3, 1.37);
  S.add(sun, fill, hemi);
  const sky = new T.Mesh(
    new T.SphereGeometry(176, 32, 32),
    new T.ShaderMaterial({
      uniforms: { night },
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        "varying vec3 D;void main(){D=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `
uniform float night;varying vec3 D;
void main(){
 vec3 ray=normalize(D);
 float a=max(0.,dot(ray,normalize(vec3(-.54,.47,-.76))));
 vec3 col=mix(vec3(1.4,1.05,.82),vec3(.047,.46,1.09),smoothstep(-.3,.069,ray.y));
 col=mix(col,vec3(.015,.16,.59),smoothstep(.03,.37,ray.y));
 vec3 day=col+vec3(1.,.82,.52)*(pow(a,7.)*.44+pow(a,70.)*3.+pow(a,950.)*9.);
 vec2 cell=floor(ray.xy*384.);
 float star=step(.997,fract(sin(dot(cell,vec2(71.13,43.7)))*4658.));
 vec3 dusk=mix(vec3(.112,.116,.312),vec3(.005,.009,.058),smoothstep(-.16,.32,ray.y));
 gl_FragColor=vec4(mix(day,dusk+star*.85+vec3(.54,.77,1.)*pow(a,380.),night),1.);
}`,
    }),
  );
  S.add(sky);
  const cube = new T.BoxGeometry(),
    dummy = new T.Object3D();
  function surface(type) {
    let m = new T.MeshLambertMaterial();
    m.customProgramCacheKey = () => type;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.clock = time;
      sh.uniforms.night = night;
      sh.uniforms.wind = wind;
      sh.vertexShader =
        "uniform float clock;uniform float wind; varying vec3 wp;varying vec3 lp;\n" +
        sh.vertexShader.replace(
          "#include <project_vertex>",
          `
 lp=position;
 vec4 wc=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 wc=instanceMatrix*wc;
 #endif
 ${type === "grass" ? "wc.x+=wind*.026*sin(3.3*wc.z+clock*3.+wc.x*1.8)*(.62+lp.y);" : ""}
 wp=(modelMatrix*wc).xyz;
 vec4 mvPosition=modelViewMatrix*wc;
 gl_Position=projectionMatrix*mvPosition;`,
        );
      sh.fragmentShader =
        "uniform float night; varying vec3 wp;varying vec3 lp;\n" +
        sh.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
 vec3 N=inverseTransformDirection(normal,viewMatrix);
 vec3 V=normalize(cameraPosition-wp);
 float rim=pow(max(0.,1.-max(0.,dot(V,N))),3.);
 float lit=max(0.,dot(N,normalize(vec3(-.7,1.,-.45))));
 float bevel=smoothstep(.474,.501,max(min(abs(lp.x),abs(lp.y)),min(max(abs(lp.x),abs(lp.y)),abs(lp.z))));
 ${
   type === "land" || type === "tree"
     ? `
 vec3 block=floor(wp*${type === "tree" ? "8." : "12."});
 float noise=fract(sin(dot(block,vec3(11.14,57.21,14.7)))*719.03);
 outgoingLight*=.89+.21*noise;
 outgoingLight*=.93+.14*lp.y;
 `
     : ""
 }
 ${type === "grass" ? "outgoingLight*=.86+.5*lp.y;" : ""}
 ${type === "actor" ? "outgoingLight+=diffuseColor.rgb*vec3(.18,.16,.17);" : ""}
 outgoingLight+=vec3(1.,.66,.30)*(rim*.41+bevel*.15)*(.09+lit);
 float windowLight=smoothstep(-.64,.19,sin(wp.x*3.4+wp.y*2.2+wp.z*3.7)+.58*sin(7.2*wp.x+wp.z*6.)+.43*cos(10.*wp.y-wp.z*4.5));
 outgoingLight*=mix(vec3(.91,.947,.996),vec3(1.19,1.19,1.13),windowLight);
 ${
   type === "actor"
     ? `
 float key=smoothstep(.14,.84,dot(N,normalize(vec3(-.8,1.,-.23))));
 outgoingLight+=vec3(1.,.74,.38)*key*(.075+.32*windowLight)*(.45+.53*diffuseColor.r);
 outgoingLight+=vec3(.07,.052,.026)*bevel*max(.1,lp.y*2.)*windowLight;
 `
     : ""
 }
 ${
   type === "falls" || type === "land" || type === "tree"
     ? `
 float fade=1.0-smoothstep(-11.0,-4.,wp.y);
 outgoingLight=mix(outgoingLight,vec3(1.22,1.49,1.75),fade);
 `
     : ""
 }
 outgoingLight*=mix(vec3(1.),vec3(.49,.62,.94),night);
 #include <opaque_fragment>`,
        );
    };
    return m;
  }
  let materials = {},
    pool = [];
  function B(x, y, z, w, h, d, k, rz = 0, ry = 0, rx = 0) {
    pool.push([x, y, z, w, h, d, k, rz, ry, rx]);
  }
  function batch(type = "land", cast = true, parent = S) {
    if (!pool.length) return;
    let a = new T.InstancedMesh(
      cube,
      (materials[type] ??= surface(type)),
      pool.length,
    );
    pool.forEach(([x, y, z, w, h, d, k, rz, ry, rx], i) => {
      dummy.position.set(x, y, z);
      dummy.scale.set(w, h, d);
      dummy.rotation.set(rx, ry, rz);
      dummy.updateMatrix();
      a.setMatrixAt(i, dummy.matrix);
      a.setColorAt(i, new T.Color(k));
    });
    a.castShadow = cast;
    a.receiveShadow = true;
    parent.add(a);
    pool = [];
    return a;
  }
  const matCache = new Map();
  function box(g, x, y, z, w, h, d, k, rz = 0, ry = 0, rx = 0) {
    if (!matCache.has(k)) {
      let m = surface("actor");
      m.color.set(k);
      matCache.set(k, m);
    }
    let a = new T.Mesh(cube, matCache.get(k));
    a.castShadow = a.receiveShadow = true;
    a.position.set(x, y, z);
    a.rotation.set(rx, ry, rz);
    a.scale.set(w, h, d);
    g.add(a);
    return a;
  }
  const part =
    (g) =>
    (...p) =>
      box(g, ...p);

  return {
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
  };
}
