import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import crypto from "node:crypto";

export const IGNORE_DIRS = new Set([".git", "node_modules", "__MACOSX"]);
export const IGNORE_FILES = new Set([".DS_Store"]);
export const SINGLE_MAX = 10 * 1024 * 1024;
export const TOTAL_MAX = 30 * 1024 * 1024;
export const SEMVER = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/;
export const KEBAB = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

// 与 redskillhub-upload CLI pack.mjs 的 ALLOWED_EXTENSIONS 保持同步
export const ALLOWED_EXT = new Set([
  ".md", ".txt", ".html", ".htm", ".css", ".js", ".py", ".java", ".cpp", ".c", ".h",
  ".php", ".sh", ".bat", ".ps1", ".json", ".xml", ".sql", ".ini", ".cfg", ".log",
  ".db", ".sqlite", ".sqlite3", ".mdb", ".accdb", ".sys",
]);
export const BINARY_EXT = new Set([
  ".exe", ".dll", ".so", ".dylib", ".bin", ".obj", ".o", ".a", ".lib", ".class",
  ".jar", ".war", ".ear", ".zip", ".tar", ".gz", ".rar", ".7z", ".png", ".jpg",
  ".jpeg", ".gif", ".bmp", ".ico", ".svg", ".webp", ".mp3", ".mp4", ".avi", ".mov",
  ".wav", ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx",
]);

export function parseFrontmatter(markdown) {
  const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { frontmatter: {}, body: markdown };
  const frontmatter = {};
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(":");
    if (idx <= 0) continue;
    let value = line.slice(idx + 1).trim();
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }
    frontmatter[line.slice(0, idx).trim()] = value;
  }
  return { frontmatter, body: match[2] };
}

export function listSkills(repoRoot) {
  const dir = path.join(repoRoot, "skills");
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !IGNORE_DIRS.has(e.name) && !e.name.startsWith("."))
    .map((e) => e.name)
    .sort();
}

function startsWith(buf, bytes) {
  return buf.length >= bytes.length && bytes.every((b, i) => buf[i] === b);
}
function ascii(buf, start, len) {
  return buf.length >= start + len ? buf.subarray(start, start + len).toString("ascii") : "";
}
export function hasForbiddenSignature(buf) {
  const h = buf.subarray(0, Math.min(buf.length, 512));
  return (
    startsWith(h, [0x4d, 0x5a]) ||
    startsWith(h, [0x7f, 0x45, 0x4c, 0x46]) ||
    startsWith(h, [0xfe, 0xed, 0xfa, 0xce]) ||
    startsWith(h, [0xfe, 0xed, 0xfa, 0xcf]) ||
    startsWith(h, [0xce, 0xfa, 0xed, 0xfe]) ||
    startsWith(h, [0xcf, 0xfa, 0xed, 0xfe]) ||
    startsWith(h, [0x21, 0x3c, 0x61, 0x72, 0x63, 0x68, 0x3e, 0x0a]) ||
    startsWith(h, [0xca, 0xfe, 0xba, 0xbe]) ||
    startsWith(h, [0x50, 0x4b, 0x03, 0x04]) ||
    startsWith(h, [0x50, 0x4b, 0x05, 0x06]) ||
    startsWith(h, [0x50, 0x4b, 0x07, 0x08]) ||
    startsWith(h, [0x1f, 0x8b]) ||
    startsWith(h, [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07]) ||
    startsWith(h, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]) ||
    startsWith(h, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) ||
    startsWith(h, [0xff, 0xd8, 0xff]) ||
    ascii(h, 0, 6) === "GIF87a" ||
    ascii(h, 0, 6) === "GIF89a" ||
    startsWith(h, [0x42, 0x4d]) ||
    startsWith(h, [0x00, 0x00, 0x01, 0x00]) ||
    ascii(h, 0, 3) === "ID3" ||
    startsWith(h, [0xff, 0xfb]) ||
    startsWith(h, [0xff, 0xf3]) ||
    startsWith(h, [0xff, 0xf2]) ||
    ascii(h, 4, 4) === "ftyp" ||
    (ascii(h, 0, 4) === "RIFF" && ascii(h, 8, 4) === "AVI ") ||
    startsWith(h, [0x25, 0x50, 0x44, 0x46]) ||
    startsWith(h, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]) ||
    ascii(h, 257, 5) === "ustar"
  );
}

export function walkFiles(dir, rel = "", out = []) {
  const abs = path.join(dir, rel);
  const entries = fs
    .readdirSync(abs, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const entryRel = rel ? path.join(rel, entry.name) : entry.name;
    const entryPath = path.join(dir, entryRel);
    const stat = fs.lstatSync(entryPath);
    if (stat.isSymbolicLink()) {
      out.push({ rel: entryRel.split(path.sep).join("/"), error: "不允许符号链接" });
      continue;
    }
    if (stat.isDirectory()) {
      if (IGNORE_DIRS.has(entry.name) || entry.name.startsWith(".")) continue;
      walkFiles(dir, entryRel, out);
      continue;
    }
    if (!stat.isFile() || IGNORE_FILES.has(entry.name)) continue;
    out.push({ rel: entryRel.split(path.sep).join("/"), abs: entryPath, bytes: stat.size });
  }
  return out;
}

const SECRET_PATTERNS = [
  { re: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/, label: "私钥" },
  { re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b/, label: "GitHub token" },
  { re: /\bsk-[A-Za-z0-9_-]{20,}\b/, label: "API key" },
  { re: /\bAKIA[0-9A-Z]{16}\b/, label: "AWS Access Key" },
];

/**
 * 检查单个 skill 目录。
 * 返回 { name, version, description, warnings, errors, files, totalBytes }。
 * 不抛出异常，由调用方决定如何上报/退出。
 */
export function inspectSkill(skillDir, { strict = false } = {}) {
  const errors = [];
  const warnings = [];
  const skillMd = path.join(skillDir, "SKILL.md");
  if (!fs.existsSync(skillMd)) {
    return { name: path.basename(skillDir), version: "", errors: ["缺少 SKILL.md"], warnings, files: [], totalBytes: 0 };
  }

  const markdown = fs.readFileSync(skillMd, "utf8");
  const { frontmatter } = parseFrontmatter(markdown);
  const name = (frontmatter.name || "").trim();
  const version = (frontmatter.version || "").trim();
  const description = (frontmatter.description || "").trim();

  if (!name) errors.push("SKILL.md frontmatter 缺少 name");
  else if (!KEBAB.test(name)) errors.push(`frontmatter.name 不合法（需 kebab-case）：${name}`);
  else if (name !== path.basename(skillDir)) errors.push(`frontmatter.name（${name}）与目录名（${path.basename(skillDir)}）不一致`);
  if (!version) errors.push("SKILL.md frontmatter 缺少 version");
  else if (!SEMVER.test(version)) errors.push(`frontmatter.version 不是合法 SemVer：${version}`);
  if (!description) errors.push("SKILL.md frontmatter 缺少 description");
  if (!frontmatter.slug) warnings.push("SKILL.md 缺少 slug（SkillHub 社区源需要）");
  if (!frontmatter.displayName) warnings.push("SKILL.md 缺少 displayName（SkillHub 社区源需要）");

  const entries = walkFiles(skillDir);
  const files = [];
  let totalBytes = 0;
  for (const entry of entries) {
    if (entry.error) {
      errors.push(`${entry.rel}：${entry.error}`);
      continue;
    }
    const ext = path.extname(entry.rel).toLowerCase();
    if (!ALLOWED_EXT.has(ext) || BINARY_EXT.has(ext)) {
      const message = `文件类型不在小红书 SkillHub 白名单：${entry.rel}（扩展名 ${ext || "无"}）`;
      if (strict) errors.push(message);
      else warnings.push(message);
    }
    if (entry.bytes > SINGLE_MAX) errors.push(`文件超过 10MB：${entry.rel}`);
    totalBytes += entry.bytes;
    if (totalBytes > TOTAL_MAX) errors.push("Skill 总大小超过 30MB");
    const buf = fs.readFileSync(entry.abs);
    if (hasForbiddenSignature(buf)) errors.push(`文件内容像二进制/压缩包：${entry.rel}`);
    if (ext === ".md") {
      const text = buf.toString("utf8");
      const dir = path.dirname(entry.abs);
      const re = /\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
      let m;
      while ((m = re.exec(text))) {
        const raw = m[1];
        if (/^(?:https?:|mailto:|#|data:)/i.test(raw)) continue;
        const target = decodeURIComponent(raw.split("#")[0]);
        if (!target) continue;
        if (!fs.existsSync(path.resolve(dir, target))) errors.push(`${entry.rel} 中的本地链接不存在：${raw}`);
      }
    }
    if (ext !== ".md") {
      const text = buf.toString("utf8");
      for (const { re, label } of SECRET_PATTERNS) {
        if (re.test(text)) errors.push(`${entry.rel} 疑似包含${label}，请移除后再提交`);
      }
    }
    files.push({ path: entry.rel, bytes: entry.bytes });
  }

  return { name, version, description, frontmatter, errors, warnings, files, totalBytes };
}

// ---------- deterministic zip (stored dirs excluded, fixed mtime, sorted entries) ----------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * 打包目录为确定性 zip。顶层目录为 topName。
 * 返回 { buffer, entries }
 */
export function zipDirectory(dir, topName) {
  const DOS_TIME = 0;
  const DOS_DATE = (46 << 9) | (1 << 5) | 1; // 2026-01-01 00:00:00
  const files = walkFiles(dir)
    .filter((f) => !f.error)
    .map((f) => ({ arc: `${topName}/${f.rel}`, data: fs.readFileSync(f.abs) }))
    .sort((a, b) => (a.arc < b.arc ? -1 : a.arc > b.arc ? 1 : 0));

  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { arc, data } of files) {
    const nameBuf = Buffer.from(arc, "utf8");
    const crc = crc32(data);
    const comp = zlib.deflateRawSync(data, { level: 9 });

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(comp.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, nameBuf, comp);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(0x0314, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(DOS_TIME, 12);
    central.writeUInt16LE(DOS_DATE, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(comp.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE((0o100644 << 16) >>> 0, 38);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBuf);

    offset += local.length + nameBuf.length + comp.length;
  }

  const centralBuf = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return { buffer: Buffer.concat([...locals, centralBuf, eocd]), entries: files.length };
}

export function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}
