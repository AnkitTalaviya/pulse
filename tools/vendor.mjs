// Rebuilds vendor/three/three.slim.js: the parts of three.js this game uses, without comments. About a third of the download.
// Run it after upgrading three.js, or when the game starts to use a new part of it:
//   npm install --no-save three@0.188.0
//   npm run vendor
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const acorn = createRequire(import.meta.url)('internal/deps/acorn/acorn/dist/acorn'); // the JavaScript parser that ships inside Node
const at = (path) => new URL('../' + path, import.meta.url), read = (path) => readFileSync(at(path), 'utf8');
const parse = (code, onToken) => acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', onToken });

const used = [...new Set(readdirSync(at('src')).flatMap((f) => [...read('src/' + f).matchAll(/THREE\.(\w+)/g)].map((m) => m[1])))].sort();
const CORE = 'three.core.js', MAIN = 'three.module.js', units = [], owner = new Map();
for (const file of [CORE, MAIN]) {
  const src = read('node_modules/three/build/' + file), tokens = []; let i = 0;
  for (const n of parse(src, tokens).body) {
    while (tokens[i].start < n.start) i++; const mine = []; while (i < tokens.length && tokens[i].end <= n.end) mine.push(tokens[i++]);
    if (/^(Import|Export)/.test(n.type)) continue;
    const u = { file, src, tokens: mine, names: n.id ? [n.id.name] : (n.declarations ?? []).map((d) => d.id.name), words: new Set(mine.map((t) => src.slice(t.start, t.end))) };
    units.push(u); for (const name of u.names) owner.set(file + name, u);
  }
}

// Keep what the game names, then everything those parts mention, and so on. Matching by name keeps a little too much, never too little.
const find = (file, name) => owner.get(file + name) ?? owner.get((file === CORE ? MAIN : CORE) + name), kept = new Set(), queue = used.map((name) => find(MAIN, name) ?? fail(`three.js has no ${name}`));
function fail(why) { throw new Error(why); }
while (queue.length) {
  const u = queue.pop(); if (u && !kept.has(u)) { kept.add(u); for (const w of u.words) queue.push(find(u.file, w)); }
  if (!queue.length) queue.push(...units.filter((s) => !s.names.length && !kept.has(s) && kept.has(find(s.file, [...s.words][0])))); // statements that finish a kept part, such as `Color.NAMES = ...`
}
const parts = units.filter((u) => kept.has(u)), names = (file) => parts.filter((u) => u.file === file).flatMap((u) => u.names), core = new Set(names(CORE)), clash = new Set(names(MAIN).filter((n) => core.has(n)));

/** The same tokens with only the spaces and line breaks JavaScript needs. */
function print({ file, src, tokens }) {
  let out = '', prev = null;
  for (const t of tokens) {
    let s = src.slice(t.start, t.end);
    if (t.type.label === 'string' && s.includes('\\n')) s = s.replace(/\\n(\\t)+/g, '\\n').replace(/(\\t)+/g, ' '); // indentation inside shaders
    if (file === MAIN && t.type.label === 'name' && clash.has(s) && prev?.type.label !== '.') s += '_'; // the two files each have a private one
    if (prev) {
      const gap = src.slice(prev.end, t.start), a = out.at(-1), b = s[0];
      if (gap.includes('\n') && !/[;{,([:?&|=<>+*]/.test(a) && !/[})\],;.:?&|=<>*]/.test(b)) out += '\n';
      else if (gap && ((/[\w$]/.test(a) && /[\w$#]/.test(b)) || (a === b && /[+\-/]/.test(a)))) out += ' ';
    }
    out += s; prev = t;
  }
  return out;
}
/** What the code means, leaving out where it was written. */
const meaning = (code) => JSON.stringify(parse(code), (k, v) => (['start', 'end', 'raw', 'loc'].includes(k) ? undefined : typeof v === 'string' ? v.replace(/\s+/g, ' ').replace(/_$/, '') : typeof v === 'bigint' ? String(v) : v));
const printed = parts.map((u) => { const code = print(u), first = u.tokens[0].start, last = u.tokens.at(-1).end; if (meaning(code) !== meaning(u.src.slice(first, last))) fail(`printing changed ${u.names}`); return code; });

const version = JSON.parse(read('node_modules/three/package.json')).version;
const text = `/**\n * three.js ${version}, only the parts PULSE uses. Made by tools/vendor.mjs, do not edit.\n * @license\n * Copyright 2010-2026 Three.js Authors\n * SPDX-License-Identifier: MIT\n */\n${printed.join('\n')}\nexport { ${used.join(', ')} };\n`;
writeFileSync(at('vendor/three/three.slim.js'), text);
const built = await import(at('vendor/three/three.slim.js')); for (const name of used) if (built[name] === undefined) fail(`${name} is missing from the result`);
const kb = (s) => (gzipSync(s, { level: 9 }).length / 1024).toFixed(0);
console.log(`three.js ${version}: ${used.length} names used, ${parts.length} of ${units.length} parts kept, ${kb(text)} KB compressed instead of ${+kb(read('node_modules/three/build/' + CORE)) + +kb(read('node_modules/three/build/' + MAIN))} KB.`);
