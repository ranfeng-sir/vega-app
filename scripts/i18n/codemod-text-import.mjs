// 把 `import {Text} from 'react-native'` 替换为本地化的 I18nText 包装。
// 用法: node scripts/i18n/codemod-text-import.mjs [--dry]
import fs from 'node:fs';
import path from 'node:path';
import {parse} from '@babel/parser';
import _traverse from '@babel/traverse';

const traverse = _traverse.default ?? _traverse;
const ROOT = path.resolve(import.meta.dirname, '../..');
const SRC = path.join(ROOT, 'src');
const SKIP = new Set([
  'src/components/ui/Button.tsx',
  'src/components/ui/SearchField.tsx',
  'src/components/ui/Text.tsx',
]);
const DRY = process.argv.includes('--dry');

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    if (st.isDirectory()) {
      if (name === '__tests__' || name === 'sandbox') continue;
      walk(full, out);
    } else if (/\.(tsx|ts)$/.test(name)) out.push(full);
  }
  return out;
}

let changed = 0;
for (const file of walk(SRC)) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  if (SKIP.has(rel)) continue;
  const code = fs.readFileSync(file, 'utf8');
  if (!/from 'react-native'/.test(code)) continue;
  let ast;
  try {
    ast = parse(code, {sourceType: 'module', plugins: ['typescript', 'jsx']});
  } catch {
    continue;
  }
  let rnImport = null;
  let textSpec = null;
  traverse(ast, {
    ImportDeclaration(p) {
      if (p.node.source.value !== 'react-native') return;
      for (const spec of p.node.specifiers) {
        if (spec.type === 'ImportSpecifier' && spec.imported.type === 'Identifier' &&
            spec.imported.name === 'Text') {
          rnImport = p.node;
          textSpec = spec;
        }
      }
    },
  });
  if (!rnImport || !textSpec) continue;
  const localName = textSpec.local.name;

  // 目标导入路径
  const textModule = path.join(ROOT, 'src/components/ui/Text');
  let relImport = path.relative(path.dirname(file), textModule).replace(/\\/g, '/');
  if (!relImport.startsWith('.')) relImport = './' + relImport;

  // 从 react-native 导入里移除 Text 说明符
  let importText = code.slice(rnImport.start, rnImport.end);
  const specRange = [textSpec.start, textSpec.end];
  // 找到说明符及其后的逗号/空白
  let removeStart = specRange[0];
  let removeEnd = specRange[1];
  // 向前看是否有空白+逗号模式：前一个逗号紧邻前面的说明符
  const before = importText;
  const relStart = specRange[0] - rnImport.start;
  const relEnd = specRange[1] - rnImport.start;
  const afterSpec = before.slice(relEnd);
  if (/^\s*,/.test(afterSpec)) {
    removeEnd += afterSpec.match(/^\s*,/)[0].length;
  } else {
    const beforeSpec = before.slice(0, relStart);
    const m = beforeSpec.match(/,\s*$/);
    if (m) removeStart -= m[0].length;
  }
  let newImportText = before.slice(0, removeStart - rnImport.start) + before.slice(removeEnd - rnImport.start);
  // 清理可能残留的空格
  newImportText = newImportText.replace(/\{\s*,/, '{').replace(/,\s*\}/, '}');

  const localImport = localName === 'I18nText'
    ? `import {I18nText} from '${relImport}';`
    : `import {I18nText as ${localName}} from '${relImport}';`;

  let next = code.slice(0, rnImport.start) + newImportText + code.slice(rnImport.end);
  const insertAt = rnImport.end - (rnImport.end - rnImport.start) + newImportText.length;
  next = next.slice(0, insertAt) + '\n' + localImport + next.slice(insertAt);
  changed++;
  if (DRY) {
    console.log(rel, '->', localImport);
  } else {
    fs.writeFileSync(file, next);
  }
}
console.log(DRY ? `would change ${changed} files` : `changed ${changed} files`);
