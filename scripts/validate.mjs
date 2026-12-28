#!/usr/bin/env node
/**
 * 校验 skills/ 下的所有（或指定）原创 Skill。
 *
 *   node scripts/validate.mjs            # 校验全部
 *   node scripts/validate.mjs <skill>    # 只校验一个
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { inspectSkill, listSkills } from "./lib.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const only = args.find((a) => !a.startsWith("-"));

function runSkillTests(skillDir) {
  const testFile = path.join(skillDir, "scripts", "test.js");
  if (!fs.existsSync(testFile)) return { skipped: true };
  const res = spawnSync(process.execPath, ["--test", "scripts/test.js"], {
    cwd: skillDir,
    encoding: "utf8",
    timeout: 120000,
  });
  if (res.error) return { ok: false, detail: `启动失败：${res.error.message}` };
  const out = `${res.stdout || ""}${res.stderr || ""}`;
  const passed = /# pass (\d+)/.exec(out);
  const failed = /# fail (\d+)/.exec(out);
  const ok = res.status === 0;
  return {
    ok,
    passed: passed ? Number(passed[1]) : null,
    failed: failed ? Number(failed[1]) : null,
    detail: ok ? `${passed ? `${passed[1]} tests passed` : "passed"}` : `exit ${res.status}\n${out.trim()}`,
  };
}

const all = listSkills(repoRoot);
const names = only ? all.filter((n) => n === only) : all;
if (!names.length) {
  console.error(only ? `✗ 未找到 skill：${only}（可选：${all.join(", ") || "无"}）` : "✗ skills/ 下没有任何 skill");
  process.exit(1);
}

let failed = 0;
for (const name of names) {
  const skillDir = path.join(repoRoot, "skills", name);
  const result = inspectSkill(skillDir, { strict: false });
  const tests = runSkillTests(skillDir);
  const ok = result.errors.length === 0 && (tests.skipped || tests.ok);

  console.log(`${ok ? "✓" : "✗"} ${name}@${result.version || "0.0.0"}  (${result.files.length} files, ${result.totalBytes} bytes)`);
  if (!tests.skipped) console.log(`  自检：${tests.ok ? tests.detail : `失败（${tests.detail}）`}`);
  for (const w of result.warnings) console.log(`  ⚠ ${w}`);
  for (const e of result.errors) console.log(`  ✗ ${e}`);
  if (!ok) failed += 1;
}

console.log(`\n${names.length - failed}/${names.length} skill(s) 通过校验`);
process.exit(failed ? 1 : 0);
