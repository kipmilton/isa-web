import { readFileSync, writeFileSync, mkdirSync, existsSync, realpathSync } from 'node:fs';
import { resolve, dirname, sep } from 'node:path';
import { createHash } from 'node:crypto';
const root = realpathSync('C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01');
const stage = resolve('artifacts/myplug-analytics/mobile');
const manifest = JSON.parse(readFileSync(resolve(stage, 'manifest.json'), 'utf8'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
for (const entry of manifest) {
  const target = resolve(root, entry.path);
  if (!target.startsWith(root + sep)) throw Error('Target outside mobile checkout');
  const actual = existsSync(target) ? hash(readFileSync(target)) : null;
  const next = hash(readFileSync(resolve(stage, entry.path)));
  if (actual !== entry.before && actual !== next) throw Error(`Mobile source changed: ${entry.path}`);
}
for (const entry of manifest) {
  const target = resolve(root, entry.path), next = readFileSync(resolve(stage, entry.path));
  if (existsSync(target) && hash(readFileSync(target)) === hash(next)) continue;
  if (existsSync(target)) {
    const backup = resolve('artifacts/myplug-analytics/mobile-before', entry.path);
    mkdirSync(dirname(backup), { recursive: true }); if (!existsSync(backup)) writeFileSync(backup, readFileSync(target));
  }
  mkdirSync(dirname(target), { recursive: true }); writeFileSync(target, next);
}
console.log(`Applied ${manifest.length} reviewed MyPlug mobile analytics files; original files backed up in the website workspace.`);
