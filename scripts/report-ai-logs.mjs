import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
const root = path.resolve('docs/ai-logs');
const entries = [];
for (const folder of ['person-a', 'person-b', 'person-c', 'shared'])
  for (const name of await readdir(path.join(root, folder)))
    if (name.endsWith('.md'))
      entries.push({
        name: `${folder}/${name}`,
        content: await readFile(path.join(root, folder, name), 'utf8'),
      });
entries.sort((a, b) => a.name.localeCompare(b.name));
const report = `# Team AI Collaboration Report\n\nGenerated from individual source-of-truth logs. Do not edit directly.\n\n${entries.map((entry) => `---\n\n_Source: ${entry.name}_\n\n${entry.content}`).join('\n\n')}\n`;
await writeFile(path.join(root, 'TEAM_COLLABORATION_REPORT.md'), report);
console.log(`Wrote ${entries.length} entries.`);
