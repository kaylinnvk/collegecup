/**
 * Lists every absolute http(s) URL the production build would make a browser fetch, so the
 * team can check each host from mainland China before choosing hosting.
 *
 *   npm run build && node scripts/audit-remote-assets.mjs [dist-dir]
 *
 * Exits 1 when a host other than the allow-list below is referenced from HTML, CSS or the
 * entry JavaScript. URLs inside comments or documentation strings may be reported too;
 * treat the output as a checklist, not a verdict.
 */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const dist = path.resolve(process.argv[2] ?? 'dist');
const textual = new Set(['.html', '.css', '.js', '.mjs', '.json', '.webmanifest', '.svg']);
/** Hosts that are identifiers rather than fetches (XML/SVG namespaces, spec links). */
const identifiers = new Set(['www.w3.org', 'reactjs.org', 'react.dev', 'github.com']);
const urlPattern = /https?:\/\/[^\s"'`)<>\\]+/g;

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (textual.has(path.extname(entry.name))) yield full;
  }
}

let files;
try {
  files = [];
  for await (const file of walk(dist)) files.push(file);
} catch {
  console.error(`No build found at ${dist}. Run "npm run build" first.`);
  process.exit(2);
}

const hosts = new Map();
for (const file of files) {
  const content = await readFile(file, 'utf8');
  for (const match of content.matchAll(urlPattern)) {
    let host;
    try {
      host = new URL(match[0]).hostname;
    } catch {
      continue;
    }
    if (identifiers.has(host)) continue;
    const entry = hosts.get(host) ?? { files: new Set(), example: match[0] };
    entry.files.add(path.relative(dist, file));
    hosts.set(host, entry);
  }
}

if (hosts.size === 0) {
  console.log(`No external hosts referenced in ${files.length} built text files.`);
} else {
  console.log('External hosts referenced by the build (test each from mainland China):');
  for (const [host, { files: where, example }] of [...hosts].sort()) {
    console.log(`- ${host}  e.g. ${example}\n    in ${[...where].slice(0, 3).join(', ')}`);
  }
  process.exitCode = 1;
}
