import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve('docs/ai-logs');
const folders = ['person-a', 'person-b', 'person-c', 'shared'];
const required = [
  'Task/session ID',
  'Date',
  'Developer and feature',
  'AI tool/model',
  'Task objective',
  'Original prompt',
  'AI contribution',
  'Alternatives considered',
  'Human feedback',
  'Files changed',
  'Errors and challenges',
  'Verification',
  'Outcome and next steps',
  'Branch/commit/PR',
];
const errors = [];
for (const folder of folders) {
  for (const name of await readdir(path.join(root, folder))) {
    if (!name.endsWith('.md')) continue;
    if (!/^\d{4}-\d{2}-\d{2}-[a-z0-9-]+\.md$/.test(name))
      errors.push(`${folder}/${name}: invalid filename`);
    const content = await readFile(path.join(root, folder, name), 'utf8');
    for (const heading of required)
      if (!content.includes(`## ${heading}`))
        errors.push(`${folder}/${name}: missing "${heading}"`);
    if (/service_role|VITE_SUPABASE_ANON_KEY=\S+/i.test(content))
      errors.push(`${folder}/${name}: possible credential`);
  }
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('AI collaboration logs are valid.');
