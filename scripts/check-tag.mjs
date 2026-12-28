#!/usr/bin/env node
/**
 * 校验发布 tag（形如 <skill>@<version>）与 SKILL.md 中的版本是否一致。
 * 用法：node scripts/check-tag.mjs voxel-mv-director@1.0.0
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseFrontmatter } from "./lib.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tag = process.argv[2] || "";
const idx = tag.lastIndexOf("@");
if (idx <= 0) {
  console.error(`✗ tag 格式应为 <skill>@<version>，实际：${tag}`);
  process.exit(1);
}
const name = tag.slice(0, idx);
const version = tag.slice(idx + 1);
const skillMd = path.join(repoRoot, "skills", name, "SKILL.md");
if (!fs.existsSync(skillMd)) {
  console.error(`✗ 未找到 skill：${name}`);
  process.exit(1);
}
const { frontmatter } = parseFrontmatter(fs.readFileSync(skillMd, "utf8"));
if (frontmatter.name !== name) {
  console.error(`✗ tag 中的名称（${name}）与 frontmatter.name（${frontmatter.name || ""}）不一致`);
  process.exit(1);
}
if (frontmatter.version !== version) {
  console.error(`✗ tag 版本（${version}）与 SKILL.md frontmatter.version（${frontmatter.version || ""}）不一致`);
  process.exit(1);
}
console.log(`✓ ${name}@${version} 与 SKILL.md 一致`);
