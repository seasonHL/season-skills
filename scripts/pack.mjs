#!/usr/bin/env node
/**
 * 校验并打包 skills/ 下的原创 Skill，产物位于 dist/：
 *
 *   dist/<name>-<version>.zip          可直接上传到平台 / GitHub Release 的压缩包（顶层目录 <name>/）
 *   dist/<name>-<version>.zip.sha256   压缩包校验值
 *   dist/build-report.json             构建报告
 *
 *   node scripts/pack.mjs              # 打包全部
 *   node scripts/pack.mjs <skill>      # 只打包一个
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { inspectSkill, listSkills, sha256, zipDirectory } from "./lib.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(repoRoot, "dist");
const only = process.argv.slice(2).find((a) => !a.startsWith("-"));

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
  const ok = res.status === 0;
  return { ok, passed: passed ? Number(passed[1]) : null, detail: ok ? "pass" : `exit ${res.status}\n${out.trim()}` };
}

const all = listSkills(repoRoot);
const names = only ? all.filter((n) => n === only) : all;
if (!names.length) {
  console.error(only ? `✗ 未找到 skill：${only}` : "✗ skills/ 下没有任何 skill");
  process.exit(1);
}

const report = { generatedAt: new Date().toISOString(), skills: [] };
let errors = 0;

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

for (const name of names) {
  const skillDir = path.join(repoRoot, "skills", name);
  const result = inspectSkill(skillDir, { strict: true });
  const tests = runSkillTests(skillDir);
  if (result.errors.length || (!tests.skipped && !tests.ok)) {
    errors += 1;
    console.error(`✗ ${name} 打包失败`);
    for (const e of result.errors) console.error(`  - ${e}`);
    if (!tests.skipped && !tests.ok) console.error(`  - 自检失败：${tests.detail}`);
    continue;
  }

  const { buffer, entries } = zipDirectory(skillDir, name);
  const zipName = `${name}-${result.version}.zip`;
  fs.writeFileSync(path.join(distDir, zipName), buffer);
  const digest = sha256(buffer);
  fs.writeFileSync(path.join(distDir, `${zipName}.sha256`), `${digest}  ${zipName}\n`);

  report.skills.push({
    name,
    version: result.version,
    zip: { file: zipName, bytes: buffer.length, entries, sha256: digest },
    totals: { files: result.files.length, bytes: result.totalBytes },
    checks: {
      whitelist: "pass",
      markdownLinks: "pass",
      secrets: "pass",
      unitTest: tests.skipped ? "skipped" : `pass (${tests.passed ?? "?"} tests)`,
    },
    warnings: result.warnings,
    files: result.files,
  });

  console.log(`✓ ${name}@${result.version}`);
  console.log(`  dist/${zipName}  (${buffer.length} bytes, ${entries} entries)`);
  console.log(`  SHA-256 ${digest}`);
}

if (report.skills.length) {
  fs.writeFileSync(path.join(distDir, "build-report.json"), `${JSON.stringify(report, null, 2)}\n`);
}
process.exit(errors ? 1 : 0);
