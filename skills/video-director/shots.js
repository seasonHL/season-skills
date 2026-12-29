// Dependency-free bridge for a workbench snapshot or a Node host.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { selectSkills, selectShots, invokeShots } from "./select.js";

const self = fileURLToPath(import.meta.url);
const load = (file) => JSON.parse(fs.readFileSync(file, "utf8"));

export function prepareShots(folder, board) {
  const {
    routing,
    stage,
    steps: global = [],
  } = load(path.join(folder, "plan.json"));
  if (!routing) throw Error("本轮未开启逐镜调度");
  const plan = selectShots(routing.project, routing.skills, board, { stage });
  if (plan.mode === "off") throw Error("本轮未开启逐镜调度");
  const library = new Map(routing.skills.map((s) => [s.key, s]));
  const originals = new Map(global.map((s) => [s.key, s.entry]));
  const dir = fs.mkdtempSync(path.join(folder, "shots-"));
  const entries = new Map();
  const lines = [
    "# 逐镜调度",
    plan.mode === "design"
      ? "仅用于分镜设计，禁止制作。"
      : "沿用全片约束。按镜头读取下方入口并执行，记录产物或跳过原因。",
  ];
  for (const shot of plan.shots) {
    lines.push("## " + shot.id + " · " + shot.start + "–" + shot.end + " 秒");
    if (shot.missingDesign) {
      if (shot.missingDesign.length)
        lines.push(
          "分镜待补充 · " +
            shot.missingDesign.join("、") +
            "。固定机位、静止阅读或直接切镜也写明意图。",
        );
      if (plan.mode === "execute")
        lines.push(
          "待审片 · 对照分镜检查起幅、触发与响应、落幅和下一镜，在成果记录写下实查时码和偏差。",
        );
    }
    if (!shot.steps.length) lines.push("按全片方法完成，检查衔接。");
    for (const step of shot.steps) {
      const { key } = step;
      if (!entries.has(key)) {
        if (!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(key))
          throw Error("技能标识无效");
        const file = path.resolve(folder, library.get(key).file);
        const entry = path.join(dir, key, "SKILL.md");
        const source = path.resolve(folder, originals.get(key) || file);
        try {
          const st = fs.lstatSync(source);
          if (!st.isFile() || st.size > 1024 * 1024 || !st.size)
            throw Error("无效入口");
          fs.mkdirSync(path.dirname(entry));
          fs.copyFileSync(source, entry, fs.constants.COPYFILE_EXCL);
          entries.set(key, { entry, file });
        } catch (e) {
          if (e.code !== "ENOENT") throw e;
          entries.set(key, { file, missing: true });
        }
      }
      Object.assign(step, entries.get(key));
      lines.push(
        "- " +
          step.role +
          " · $" +
          key +
          " · " +
          step.why +
          (step.missing ? "（入口缺失，跳过并注明影响）" : ""),
      );
    }
  }
  lines.push(
    "## 本轮入口",
    "相同技能可复用已读方法。资源从对应原目录按需读取。",
  );
  for (const [key, item] of entries)
    lines.push(
      "- " +
        key +
        "　" +
        (item.entry || "缺失") +
        "\n  原目录 " +
        path.dirname(item.file),
    );
  fs.writeFileSync(path.join(dir, "plan.json"), JSON.stringify(plan, null, 2));
  fs.writeFileSync(path.join(dir, "逐镜调度.md"), lines.join("\n\n") + "\n");
  return { dir, plan };
}

// Pass the text to a local agent/tool adapter. Missing skills and failed
// invocations remain visible in the receipt and never count as applications.
export async function runShots(prepared, invoke) {
  const { dir, plan } = prepared;
  if (plan.mode !== "execute") return [];
  if (typeof invoke !== "function") throw Error("缺少宿主技能执行器");
  // Claim the attempt before any callback can perform work, even on a retry.
  const target = path.join(dir, "results.json");
  const fd = fs.openSync(target, "wx");
  try {
    const cache = new Map();
    const results = await invokeShots(plan, async (shot, step) => {
      if (step.missing) return { status: "skipped", detail: "技能文件缺失" };
      if (!cache.has(step.key))
        cache.set(step.key, fs.readFileSync(step.entry, "utf8"));
      return invoke(shot, step, cache.get(step.key));
    });
    fs.writeFileSync(fd, JSON.stringify(results, null, 2));
    return results;
  } finally {
    fs.closeSync(fd);
  }
}

// Standalone plans never require a host snapshot or execute other skills.
export function storyboard(input, available = []) {
  const {project = {}, context = {}, shots} = Array.isArray(input) ? {shots: input} : input;
  const global = selectSkills(project, available, context);
  const plan = selectShots(project, available, shots, context);
  return {
    goal: global.goal,
    steps: global.steps,
    mode: plan.mode,
    shots: plan.shots.map((row, i) => {
      const {action, focus, motion, result, transition, sound} = shots[i];
      const review = [
        focus ? '起幅聚焦' + focus : '明确单一焦点',
        motion ? '核对运动与反馈时机' : '确认机位与动作起点',
        result ? '确认结果停留足够阅读' : '补充落幅状态',
        transition ? '复核接缝前后运动方向' : '确认下镜衔接',
      ];
      return {...row, action, focus, motion, result, transition, sound, review};
    }),
  };
}

export function catalog(directory) {
  return fs.readdirSync(directory, {withFileTypes:true})
    .filter(item => item.isDirectory() && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(item.name))
    .filter(item => fs.lstatSync(path.join(directory, item.name, 'SKILL.md'),
      {throwIfNoEntry:false})?.isFile())
    .map(item => ({key:item.name}));
}

if (process.argv[1] && fs.existsSync(process.argv[1]) &&
    fs.realpathSync(process.argv[1]) === fs.realpathSync(self)) {
  const [board, flag, directory, ...rest] = process.argv.slice(2);
  if (!board || rest.length || (flag && (flag !== '--skills' || !directory)))
    throw Error('Usage: node shots.js board.json [--skills DIRECTORY]');
  const result = storyboard(load(board), directory ? catalog(directory) : []);
  console.log(JSON.stringify(result, null, 2));
}
