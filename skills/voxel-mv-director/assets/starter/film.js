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
import { stage } from "./stage.js";
import { score } from "./score.js";
import { island } from "./island.js";
import { buildCast } from "./cast.js";
import { atmosphere, lettering } from "./effects.js";
import { setup } from "./custom.js";
export function createFilm(canvas, plan) {
  const kit = stage(canvas, plan);
  const { S, C, R, sky, time, night } = kit;
  const world = plan.landscape === "island" ? island(kit) : { update() {} };
  const cast = buildCast(kit, plan.cast);
  const weather = atmosphere(kit);
  const titles = lettering(kit, plan);
  const direct = setup(kit, cast, world, plan);
  const hdr = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(1, 1),
    samples: 4,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  });
  const comp = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = {
    night,
    image: { value: hdr.texture },
    depthTex: { value: hdr.depthTexture },
    focus: { value: 4 },
    px: { value: new T.Vector2() },
    sunPos: { value: new T.Vector2() },
    amount: { value: 1 },
  };
  const finish = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader:
      "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: `
varying vec2 v;uniform sampler2D image,depthTex;uniform float night;uniform float focus,amount;uniform vec2 px,sunPos;
float dist(vec2 q){return 16.8/(210.-texture2D(depthTex,q).r*209.92);}
vec3 film(vec3 x){
 x=max(vec3(0.),x-.009);
 return mix(x,.66+.43*(1.-exp(-max(vec3(0.),x-.66)*2.34)),step(vec3(.66),x));
}
void main(){
 float z=dist(v);
 vec2 ar=vec2(px.x/px.y,1.);
 float coc=amount*min(.019,abs(1.-focus/z)*.0074);
 vec3 col=texture2D(image,v).rgb;
 float ao=0.;
 vec2 p=vec2(0.,1.);
 mat2 spin=mat2(-.7374,.67549,-.67549,-.7374);
 float total=1.;
 float rad=clamp(.083/z,.002,.034);
 for(int i=0;i<20;i++){
 p=spin*p;
 vec2 d=p*ar*sqrt((float(i)+.5)*.05);
 float dz=z-dist(v+d*rad);
 ao+=smoothstep(.009,.09,dz)*(1.-smoothstep(.085,.31,dz));
 if(coc>.0003){
 vec2 q=v+d*coc;
 float w=smoothstep(-.45,-.04,dist(q)-z);
 col+=textureLod(image,q,max(0.,log2(coc/px.y)-1.87)).rgb*w;total+=w;}
 }
 col/=total;
 col*=1.-.028*ao;
 vec3 bloom=vec3(0.);
 for(int j=0;j<8;j++){
 p=spin*p;
 bloom+=max(vec3(0.),textureLod(image,v+p*ar*.007,3.).rgb-.72)*.045;
 bloom+=max(vec3(0.),textureLod(image,v+p*ar*.036,5.).rgb-.62)*.028;
 }
 vec2 v2=(v-vec2(.49,.55));
 float flare=pow(max(0.,1.-length((v-sunPos)*vec2(.98,.72))*.79),3.);
 float slant=(v.x-sunPos.x)/(sunPos.y-v.y);
 float blades=.42+.21*sin(18.*slant)+.18*cos(41.*slant)+.09*sin(75.*slant);
 col+=bloom+vec3(1.,.67,.31)*flare*(1.-night)*(.2+.42*blades*smoothstep(2.,16.,z));
 col*=1.13-.48*dot(v2,v2);
 col=mix(col,vec3(.029,.034,.117),.05);
 col=mix(vec3(dot(col,vec3(.2126,.7152,.0722))),col,1.105);
 col=film(col*vec3(.975,1.015,1.018));
 col=pow(col,vec3(.473,.47,.46));
 gl_FragColor=vec4(col,1.);
}`,
  });
  comp.add(new T.Mesh(new T.PlaneGeometry(2, 2), finish));
  const aim = new V();
  const shutter = [0, 1, 2].map(() => new T.WebGLRenderTarget(1, 1));
  const exposure = new T.Scene();
  exposure.add(
    new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms: {
          a: { value: shutter[0].texture },
          b: { value: shutter[1].texture },
          c: { value: shutter[2].texture },
        },
        vertexShader: finish.vertexShader,
        fragmentShader: `varying vec2 v;uniform sampler2D a,b,c;void main(){gl_FragColor=.25*texture2D(a,v)+.5*texture2D(b,v)+.25*texture2D(c,v);}`,
      }),
    ),
  );
  function sample(f, target) {
    const tick = score(plan, f),
      { x, shot, camera, seconds } = tick;
    const [ex, ey, ez, tx, ty, tz, lens] = camera;
    const origin = shot.absolute ? 0 : x;
    time.value = seconds;
    aim.set(origin + tx, ty, tz);
    C.position.set(origin + ex, ey, ez);
    C.fov = lens;
    C.updateProjectionMatrix();
    C.lookAt(aim);
    C.updateMatrixWorld();
    const distance = C.position.distanceTo(aim);
    uniforms.focus.value = shot.focus ?? Math.max(0.25, distance - 0.18);
    uniforms.amount.value = shot.dof ?? 1.19 - 0.7 * step(5, 35, distance);
    uniforms.sunPos.value.set(0.08 - 0.29 * step(5, 35, distance), 1.23);
    sky.position.copy(C.position);
    weather(tick, distance);
    cast.perform(tick);
    direct(tick);
    world.update(seconds, aim);

    R.setRenderTarget(hdr);
    R.render(S, C);
    R.setRenderTarget(target);
    R.render(comp, ortho);
  }
  function draw(frame, w, h) {
    if (w !== hdr.width || h !== hdr.height) {
      R.setSize(w, h, false);
      C.aspect = w / h;
      hdr.setSize(w, h);
      uniforms.px.value.set(1 / w, 1 / h);
    }
    if (plan.shutter === 3) {
      let current = score(plan, frame).shot;
      for (let i = 0; i < 3; i++) {
        shutter[i].setSize(w, h);
        let f = frame + (i - 1) * 0.126;
        if (f < 0 || f >= plan.frames || score(plan, f).shot !== current)
          f = frame;
        sample(f, shutter[i]);
      }
      R.setRenderTarget(null);
      R.render(exposure, ortho);
    } else sample(frame, null);
    if (plan.titles.length) {
      titles.update(score(plan, frame));
      R.autoClear = false;
      R.clearDepth();
      R.render(titles.layer, C);
      R.autoClear = true;
    }
    if (R.getContext().isContextLost()) throw Error("WebGL context lost");
  }
  function dispose() {
    const resources = new Set([hdr, ...shutter]);
    for (const scene of [S, comp, exposure, titles.layer])
      scene.traverse((node) => {
        if (node.isInstancedMesh) resources.add(node);
        if (node.geometry) resources.add(node.geometry);
        if (node.material)
          for (const m of [node.material].flat()) resources.add(m);
      });
    resources.forEach((q) => q.dispose());
    world.dispose?.();
    R.dispose();
  }
  return { draw, dispose };
}
