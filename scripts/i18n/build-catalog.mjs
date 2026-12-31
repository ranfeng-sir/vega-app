// 把 subagent 产出的 JSON 译文合并为 TypeScript 词典文件。
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');
const I18N = path.join(ROOT, 'scripts/i18n');
const OUT = path.join(ROOT, 'src/lib/i18n');

const parts = [
  ['zh-part-1.json', 'part1'],
  ['zh-part-2.json', 'part2'],
  ['zh-part-3.json', 'part3'],
  ['zh-part-4.json', 'part4'],
  ['zh-part-5.json', 'part5'],
  ['zh-part-7.json', 'part6'],
  ['zh-part-8.json', 'part7'],
];

for (const [jsonFile, name] of parts) {
  const full = path.join(I18N, jsonFile);
  if (!fs.existsSync(full)) {
    console.error('missing', jsonFile);
    process.exitCode = 1;
    continue;
  }
  const data = JSON.parse(fs.readFileSync(full, 'utf8'));
  const entries = Object.entries(data).map(
    ([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`,
  );
  const content = `// 自动生成：scripts/i18n/build-catalog.mjs\nconst ${name.toUpperCase()}: Record<string, string> = {\n${entries.join('\n')}\n};\nexport {${name.toUpperCase()} as ZH_${name.toUpperCase()}};\n`;
  fs.writeFileSync(path.join(OUT, `zh/${name}.ts`), content);
  console.log(name, Object.keys(data).length);
}

const patternFile = path.join(I18N, 'zh-patterns.json');
if (fs.existsSync(patternFile)) {
  const patterns = JSON.parse(fs.readFileSync(patternFile, 'utf8'));
  const entries = patterns.map(
    ([src, zh]) => `  [${JSON.stringify(src)}, ${JSON.stringify(zh)}],`,
  );
  const content = `/**\n * 含变量的文案模板，由 scripts/i18n/build-catalog.mjs 生成。\n * 源串与译文都用 {0}、{1} 表示依次出现的变量。\n */\nexport const ZH_PATTERNS: ReadonlyArray<readonly [string, string]> = [\n${entries.join('\n')}\n];\n`;
  fs.writeFileSync(path.join(OUT, 'zhPatterns.ts'), content);
  console.log('patterns', patterns.length);
} else {
  console.error('missing zh-patterns.json');
  process.exitCode = 1;
}
