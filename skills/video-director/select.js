// One pure planner for the composer, task documents and portable agents.
// Inputs are the user's brief and typed roles, never the contents of media.
export const directorKey = "video-director";

const browser = "browser-demo-video";
const rawCapture =
  /(?:只|仅)(?:需|要|做|保留|提供|输出|交付)?(?:原始|原版|纯)?(?:(?:网页|网站|浏览器)?录屏|录制(?:网页|网站|浏览器|操作)|采集网页)|纯录屏/;
const noMotion =
  /(?:不要|不加|不用|无需|禁止|去掉|无)(?:任何|做|加)?(?:动效|动画|运镜)/;
const webDemo =
  /(?:网站|官网|网页|浏览器|web)\s*(?:演示|实测|录屏|操作)|演示.{0,4}(网站|网页)|真实操作|browser-demo-video|录制.{0,8}(网页|网站|操作)|(?:只|仅)(?:要|做)?(?:原始|纯)?录屏|纯录屏|录屏演示|实操演示|browser demo|screen recording/i;
const routes = [
  // Prefer a specific visual treatment or an existing project over a generic promo.
  [
    /体素|方块小人|像素方块|voxel/i,
    ["voxel-mv-director", "three"],
    "按体素关节、布景与镜头组织表演",
  ],
  [
    /水彩|手绘|手画|水墨|watercolou?r|hand.drawn/i,
    ["painted-animation"],
    "分层绘制笔触和主体动作",
  ],
  [
    /爆炸图|爆炸视图|爆炸动|爆炸拆解|产品拆解|零件拆解|爆炸分解|内部结构|拆装|拆解.{0,6}(零件|装配|产品)|重新装配|exploded view/i,
    ["product-explode", "three"],
    "按装配关系安排拆分、标注和复位",
  ],
  [
    /等距|轴测|线稿|线框|橙线|isometric/i,
    ["iso-line-motion"],
    "建立等距结构与连续的视觉引导",
  ],
  [/立体数字|数字章节/, ["silver-chapter"], "制作章节数字的立体出入场"],
  [/四格漫画/, ["four-panel-comic-generator"], "用四个连续画面表现转折"],
  [
    /横转竖|横屏.{0,6}竖屏|竖屏重剪|竖屏重构|reframe/i,
    ["vertical-video-recut"],
    "重新安排竖幅取景并核对裁切",
  ],
  [
    /更新日志|版本更新|changelog/i,
    ["changelog-video", "code-brand-film"],
    "用实际界面证明功能变化",
  ],
  [webDemo, [browser], "按分镜采集真实操作、反馈和结果，保留原始画面"],
  [
    /产品宣传|品牌片|品牌宣传|产品录屏|软件宣传|软件演示|应用演示|功能演示|SaaS|产品片|产品演示|产品发布|宣传片|发布短片|promotional|product (demo|launch|promo)|brand film/i,
    ["video-shotcraft", "code-brand-film", "ui-motion-craft"],
    "从产品实景选镜，展示功能变化与结果",
  ],
  [
    /片头|操作开场|intro\b/i,
    ["remotion-ui-intro", "ui-motion-craft"],
    "按开场主体设计交互和推拉",
  ],
  [
    /界面|\bui\b|按钮|控件|交互演示|微交互|shared element/i,
    ["ui-motion-craft"],
    "让点击反馈、控件状态与镜头同步",
  ],
  [
    /卡点|节拍|鼓点|节奏同步|音乐驱动|beat.sync|beat.drop/i,
    ["beat-motion-director"],
    "实听并标注节拍和镜头落点",
  ],
  [
    /虚拟歌手|vocaloid/i,
    ["vocaloid-style-mv", "music-video"],
    "组织角色表演与歌词段落",
  ],
  [
    /音乐视频|歌词动画|音乐短片|音乐录影|\bmv\b|music video/i,
    ["music-video", "beat-motion-director"],
    "按音乐段落设计画面变化",
  ],
  [
    /动效集锦|动效展示|showreel|motion reel/i,
    ["hyperframes-motion-reel"],
    "统一各段动效的节奏与收尾",
  ],
  [/幻灯片|相册视频|slideshow/i, ["slideshow"], "按素材和阅读时间组织画面"],
  [
    /讲解|原理|科普|教学动画|数据可视化|图表|explainer|data visuali[sz]ation/i,
    ["nano-code2video"],
    "用可复查的图形变化讲清因果",
  ],
  [/三维|3d|webgl/i, ["three"], "先用几何体确认机位、光影与遮挡"],
  [
    /动效|动画|motion graphics|animation/i,
    ["motion-doctrine"],
    "安排主体、动作曲线和镜头节奏",
  ],
];
const implementations = [
  [/three\s*\.?js|三维|\b3d\b|webgl/i, "three", "校验三维运动和空间关系"],
  [/gsap/i, "gsap", "编排可定位的动画时间线"],
  [/anime\.?js/i, "animejs", "按帧定位 Anime.js 时间线"],
  [/lottie/i, "lottie", "按帧合成矢量动画"],
  [/webgpu|typegpu/i, "typegpu", "校验 GPU 场景和逐帧输出"],
  [/css\s*动画|css animation/i, "css-animations", "固定 CSS 动画时间"],
  [/\bwaapi\b/i, "waapi", "设置网页动画的播放时点"],
  [/hyperframes/i, "hyperframes", "按 HTML 工程时间线合成"],
  [/remotion/i, "remotion-best-practices", "沿用 Remotion 帧时钟"],
];
const localWork = [
  [
    /字幕|听写|转写|srt\b|caption|subtitles?/i,
    "captions-overlay",
    "核对字幕断句、落点和安全边距",
  ],
  [/转场|transition/i, "seam-craft", "检查两镜头接缝与运动连续性"],
  [
    /配音|旁白|发音|我的音色|我的声音|本人音色|voice.?over/i,
    "f5-tts-mlx",
    "按授权声音处理指定的旁白片段",
  ],
  [/光标|鼠标|cursor/i, "oversized-cursor", "突出真实指针轨迹和点击反馈"],
];
// Never match against URL slugs, reference content or previous agent output.
const negative =
  /(?:不要|不用|不需要|无需|无须|(?:不|无)(?=配音|旁白|字幕|转场|卡点)|不加|不做|不使用|取消|去掉|禁止|别用|避免|without\b|\bno\b)(?:使用|用|加|做)?[ \t]*([^，。；,;\n]*?)(?=，|。|；|,|;|\n|改用|改为|换成|只要|只做|\s|$)/gi;
const preserve =
  /保留|沿用|保持|不动|不变|照旧|不要动|别改|不修改|不用改|不需要改|不要改/;
const silent = /静音|无声|无音轨|silent\b/i;
const editing =
  /(?:只|仅|单独|专门|仅需|only\b)(?!用|使用)[^，。；,;\n]{0,8}(?:字幕|文案|封面|音轨|配音|旁白|转场|光标|改|替换|换|修|调整|srt|caption|audio|cover)|^(?:修改|调整|替换|更换|修正|校对|重做).{0,5}(?:字幕|文案|封面|音轨|配音|旁白|转场|光标)/i;
const music = new Set([
  "beat-motion-director",
  "music-video",
  "generate-audio",
  "f5-tts-mlx",
  "guided-music-video",
  "vocaloid-style-mv",
]);
const stageGoals = [
  "围绕本轮目标完成制作与验收",
  "仅提取和核实参考素材",
  "仅按时间码分析参考，不重制",
  "只做策划与分镜，所列技能仅用于设计",
  "只制作或整理本轮所需素材",
  "只合成指定画面、音轨和字幕",
  "审片并仅修复指定问题",
  "仅交付指定社媒资料",
  "仅提炼可复用方法与参数",
];
const clean = (text) =>
  text
    .replace(/https?:\/\/[^\s，。；、]+/gi, "")
    .split(/[，。；,;\n]/)
    .map((part) => (preserve.test(part) ? "" : part.replace(negative, "")))
    .join("，")
    .trim();
const names = (text) =>
  new Set(
    Array.from(text.matchAll(/\$([a-z0-9_-]+)/gi), (m) => m[1].toLowerCase()),
  );

function scope(p, stage, task) {
  const spoken = p.format === "口播",
    writing = spoken && stage === 3;
  const feedback = p.feedback?.trim() || "";
  const initial = [p.brief?.trim() || p.name, p.effects, p.method, p.sound]
    .filter(Boolean)
    .join("，");
  const focus = feedback || initial;
  const narrow =
    editing.test(focus) ||
    (!!feedback &&
      /(?:字幕|配音|旁白|转场|文案|封面|音轨|发音).{0,5}(?:改|错|换|调整|修|重做)/.test(
        feedback,
      ));
  const analysis =
    stage === 2 ||
    ([0, 3].includes(stage) &&
      ((writing && task.analyzeOnly) ||
        /(?:只|仅)(?:做|要|需)?(?:分析|拆解参考|拆解视频)/.test(focus)));
  return { spoken, writing, initial, feedback, focus, narrow, analysis };
}

// Project constraints remain binding even if an individual shot suggests more work.
export function shotMode(p, { stage = 0, task = {}, preview = false } = {}) {
  const { analysis, writing, narrow, focus } = scope(p, stage, task);
  if (
    preview ||
    p.autoDirector === false ||
    task.analyzeOnly ||
    analysis ||
    writing ||
    narrow ||
    rawCapture.test(focus) ||
    ![0, 3, 4, 5].includes(stage) ||
    /(?:只|仅)(?:要|需|做|写)?(?:文案|脚本|写稿|口播稿|旁白稿|分析|拆解参考)/.test(
      focus,
    )
  )
    return "off";
  return stage === 3 || /(?:只|仅)(?:做|要|需|写)?(?:策划|分镜)/.test(focus)
    ? "design"
    : "execute";
}

export function selectSkills(p, skills, context = {}) {
  const plan = select(p, skills, context);
  if (context.preview) plan.goal = "仅核对技能路径与依赖，不执行制作";
  return plan;
}

function select(p, skills, { stage = 0, task = {} }, shot) {
  const enabled = p.autoDirector !== false;
  const items = new Map(skills.map((s) => [s.key, s]));
  const manual = [...new Set(shot ? [] : p.skills || [])].filter(
    (k) => k !== directorKey,
  );
  const steps = [];
  const plan = { enabled, steps, goal: stageGoals[stage] };
  const seen = new Set();
  function add(key, role, why) {
    if (key === "f5-tts-mlx" && p.voiceId === "off") return false;
    if (!items.has(key) || seen.has(key) || key === directorKey) return false;
    steps.push({ key, role, why });
    seen.add(key);
    return true;
  }
  const roles = [
    ...Object.values(p.roles || {}),
    ...(p.attachments || []).map((a) => a.role),
  ];
  const { spoken, writing, initial, feedback, focus, narrow, analysis } = scope(
    p,
    stage,
    task,
  );
  const ref =
    !shot &&
    ((task.reference && !task.analyzeOnly) ||
      task.links?.length ||
      p.reference?.trim() ||
      roles.includes("参考视频"));
  if (
    enabled &&
    !shot &&
    task.links?.length &&
    !task.local &&
    [0, 1, 2, 3].includes(stage) &&
    (!narrow || writing || analysis || stage === 1)
  ) {
    add("douyin-video-extract", "前置", "提取指定参考片并核对作品身份");
  }
  if (!enabled) {
    for (const k of manual) add(k, "手选", "仅在当前任务范围内使用");
    return plan;
  }
  if (analysis || writing || [1, 7, 8].includes(stage)) {
    if (analysis) plan.goal = stageGoals[2];
    else if (writing) plan.goal = "仅写本人口播稿，等待实录，禁止配音和渲染";
    return plan;
  }
  const raw = feedback && !narrow ? feedback + "，" + initial : focus;
  const banned = [...[raw, shot].filter(Boolean).join("，").matchAll(negative)]
    .map((m) => m[1])
    .join("，");
  const positive = clean(shot || raw);
  const current = clean(shot || focus);
  const named = shot ? new Set() : names(positive);
  const forbidden = names(banned);
  for (const [re, key] of [...localWork, ...implementations])
    if (re.test(banned)) forbidden.add(key);
  for (const [re, keys] of routes) if (re.test(banned)) forbidden.add(keys[0]);
  const muted =
    silent.test(clean(raw)) ||
    silent.test(positive) ||
    /声音|全部音频|任何声音/.test(banned);
  const recording =
    spoken ||
    roles.includes("口播实录") ||
    /口播实录|口播.{0,6}剪|剪.{0,8}口播|去口误|删.{0,4}口误|talking.head/i.test(
      clean(raw),
    );
  const keepVoice =
    shot &&
    /(?:保留|沿用|保持|不要改|不改|不动)(?:原有|现有|原)?(?:旁白|配音|人声|音轨|原声)|(?:旁白|配音|人声|音轨)(?:不变|保留|照旧|不动)/.test(
      [raw, shot].join("，"),
    );
  const allowed = (k) =>
    !(shot && (items.get(k)?.remote || items.get(k)?.delegates)) &&
    !forbidden.has(k) &&
    !(muted && music.has(k)) &&
    !(k === "f5-tts-mlx" && (keepVoice || recording || roles.includes("旁白")));
  const local = localWork.filter(([re]) => re.test(positive));
  if (
    !shot &&
    (roles.includes("字幕") || spoken) &&
    !narrow &&
    !stage &&
    !local.includes(localWork[0])
  )
    local.push(localWork[0]);
  function choose(keys, why) {
    // If a user selected an implementation for this family, prefer it on
    // matching shots without forcing it onto unrelated shots.
    const preferred = shot
      ? (p.skills || []).filter((k) => keys.includes(k))
      : [];
    for (const key of new Set([...preferred, ...keys])) {
      if (seen.has(key)) return true;
      if (!allowed(key)) continue;
      const hasMain = steps.some((s) => s.role === "主技能");
      if (hasMain && steps.filter((s) => s.role === "辅助").length >= 2)
        return false;
      if (add(key, hasMain ? "辅助" : "主技能", why)) return true;
    }
    return false;
  }
  const partial = narrow || stage === 6;
  for (const k of manual) {
    if (
      !allowed(k) ||
      (partial && !(named.has(k) || local.some(([, key]) => key === k)))
    )
      continue;
    add(
      k,
      steps.some((s) => s.role === "主技能") ? "手选" : "主技能",
      "用户手动选用",
    );
  }
  // Explicit names take priority over extension keywords and generic styles.
  for (const k of named)
    if (!items.get(k)?.delegates && !items.get(k)?.remote)
      choose([k], "需求明确点名技能");
  if (partial) {
    if (narrow && !stage)
      plan.goal = "仅处理本轮指定修改，其他画面、声音和交付保持原样";
    for (const [, key, why] of local) choose([key], why);
    return plan;
  }
  const captureOnly = rawCapture.test(focus);
  const designDemo =
    !captureOnly &&
    stage !== 4 &&
    !noMotion.test(raw + "，" + (shot || "")) &&
    allowed("ui-motion-craft");
  function planDemo(why) {
    if (!allowed(browser)) return false;
    if (designDemo) {
      choose(["ui-motion-craft"], "先设计焦点、景别、动作反馈和镜间衔接");
      if (
        stage === 3 ||
        stage === 5 ||
        shotMode(p, { stage, task }) === "design"
      )
        return true;
    }
    return choose([browser], why);
  }
  const matched = skills.find(
    (s) =>
      s.custom &&
      s.triggers?.some((t) => positive.toLowerCase().includes(t.toLowerCase())),
  );
  if (matched && !steps.some((s) => s.role === "主技能"))
    choose([matched.key], "匹配扩展声明的用途");
  if (recording && !shot) {
    if (!stage) plan.goal = "保留本人实录原声，按录制内容选段与对齐";
    choose(["auto-talk-edit"], "去除重录与停顿，核对原声");
    if (/竖屏|横转竖|reframe/i.test(positive))
      choose(["vertical-video-recut"], "按竖屏重新取景并核对字幕位置");
  } else if (/视频转模板|提取模板|可复用模板/.test(positive) && ref) {
    choose(["openmotion-video-to-template"], "提取可编辑参数和替换位置");
  } else if (/复刻|复现参考|重制参考|remake/i.test(positive) && ref) {
    choose(
      ["openmotion-recreate", "reverse-any-video"],
      "按授权参考重建可编辑镜头",
    );
  } else {
    if (
      seen.has(browser) ||
      (seen.has("ui-motion-craft") && webDemo.test(positive))
    )
      planDemo("按分镜采集或复用真实操作与反馈");
    if (!steps.some((s) => s.role === "主技能")) {
      for (const text of [current, positive]) {
        if (
          routes.some(
            ([re, keys, why]) =>
              re.test(text) &&
              !forbidden.has(keys[0]) &&
              (keys[0] === browser ? planDemo(why) : choose(keys, why)),
          )
        )
          break;
      }
    }
    if (
      !shot &&
      (ref ||
        /按参考|借鉴.{0,4}风格|按演示风格|参考.{0,5}(节奏|风格)/.test(positive))
    ) {
      if (!stage) plan.goal = "拆解参考的节奏与动作，用本期素材原创";
      if (!manual.length)
        choose(
          ["openmotion-director", "style-sampling"],
          "只参考分镜和时序方法，按本期内容创作",
        );
    }
  }
  if (seen.has(browser) && !stage) {
    if (captureOnly) {
      plan.goal = "仅按要求采集原始录屏，核对操作与结果，不制作成片";
      return plan;
    }
    if (designDemo)
      plan.goal =
        "先设计每镜的焦点、动作与衔接，再按分镜采集或复用实录，合成后逐镜审片";
  }
  // A voiced shot reserves one slot before optional rendering helpers.
  if (shot)
    for (const [, key, why] of local)
      if (key === "f5-tts-mlx") choose([key], why);
  if (!recording && /体素|方块小人|voxel/i.test(positive))
    choose(["three"], "核对三维关节与机位");
  if (!recording && /卡点|节拍|鼓点|音乐驱动|beat.sync/i.test(positive))
    choose(["beat-motion-director"], "按实际音频安排动作落点");
  if (
    (designDemo || !seen.has(browser)) &&
    /界面|\bui\b|控件|按钮|交互演示/i.test(positive)
  )
    choose(["ui-motion-craft"], "核对交互反馈与共享元素");
  for (const [re, key, why] of implementations)
    if (re.test(positive)) choose([key], why);
  for (const [, key, why] of local) choose([key], why);
  return plan;
}

// Only the production directions written by the author participate in routing.
// Titles, narration text, URLs, and content of linked media are not instructions.
export function selectShots(project, skills, shots, context = {}) {
  const mode = shotMode(project, context);
  if (mode === "off") return { mode, shots: [] };
  if (!Array.isArray(shots) || !shots.length || shots.length > 2000)
    throw Error("请提供 1 至 2000 个按时间顺序排列的镜头");
  const ids = new Set();
  let last = -1;
  const demo =
    context.stage !== 4 &&
    selectSkills(project, skills, { ...context, stage: 0 }).steps.some(
      (s) => s.key === browser,
    );
  const rows = shots.map((shot, i) => {
    const {
      id,
      start,
      end,
      action,
      focus = "",
      result = "",
      motion = "",
      transition = "",
      sound = "",
      narration = "",
    } = shot || {};
    if (
      typeof id !== "string" ||
      !/^[\p{L}\p{N}_-]{1,64}$/u.test(id) ||
      ids.has(id) ||
      !Number.isFinite(start) ||
      start < 0 ||
      start < last ||
      !Number.isFinite(end) ||
      end <= start ||
      ![action, focus, result, motion, transition, sound, narration].every(
        (t) => typeof t === "string" && t.length <= 2000,
      ) ||
      !action.trim()
    )
      throw Error("第 " + (i + 1) + " 镜的标识、时码或动作无效");
    ids.add(id);
    last = start;
    const direction = [
      action,
      motion,
      transition,
      sound,
      narration.trim() ? "旁白" : "",
    ]
      .filter(Boolean)
      .join("，")
      .replace(/\$[a-z0-9_-]+/gi, "");
    const { steps } = select(project, skills, context, direction);
    const row = { id, start, end, steps };
    if ((demo || steps.some((s) => s.key === browser)) && context.stage !== 4) {
      const fields = {
        焦点: focus,
        动作与机位: motion,
        结果与停留: result,
        衔接: transition,
      };
      row.missingDesign = Object.keys(fields).filter(
        (key) => !fields[key].trim(),
      );
    }
    return row;
  });
  return { mode, shots: rows };
}

// Host code supplies trusted adapters. Never execute any command embedded in a shot.
export async function invokeShots(plan, invoke) {
  if (plan.mode !== "execute") return [];
  if (typeof invoke !== "function") throw Error("缺少宿主技能执行器");
  const results = [];
  for (const shot of plan.shots)
    for (const step of shot.steps) {
      let status = "failed",
        detail;
      try {
        const response = await invoke(shot, step);
        if (
          !["applied", "skipped"].includes(response?.status) ||
          typeof response.detail !== "string" ||
          !response.detail.trim()
        )
          throw Error("缺少产物或跳过原因");
        ({ status, detail } = response);
      } catch (error) {
        detail = String(error?.message || error);
      }
      results.push({ id: shot.id, key: step.key, status, detail });
    }
  return results;
}
