// 把 JSX 字面量 placeholder="..." 包装为 placeholder={translate('...')}
import fs from 'node:fs';
import path from 'node:path';
import {parse} from '@babel/parser';
import _traverse from '@babel/traverse';

const traverse = _traverse.default ?? _traverse;
const ROOT = path.resolve(import.meta.dirname, '../..');
const SRC = path.join(ROOT, 'src');
const SKIP = new Set(['src/components/ui/SearchField.tsx']);

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    if (st.isDirectory()) {
      if (name === '__tests__' || name === 'sandbox') continue;
      walk(full, out);
    } else if (/\.tsx$/.test(name)) out.push(full);
  }
  return out;
}

let changed = 0;
for (const file of walk(SRC)) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  if (SKIP.has(rel)) continue;
  let code = fs.readFileSync(file, 'utf8');
  if (!code.includes('placeholder=')) continue;
  const ast = parse(code, {sourceType: 'module', plugins: ['typescript', 'jsx']});
  const edits = [];
  traverse(ast, {
    JSXAttribute(p) {
      if (p.node.name.type !== 'JSXIdentifier' || p.node.name.name !== 'placeholder') return;
      const val = p.node.value;
      let str;
      if (val?.type === 'StringLiteral') str = val.value;
      else if (val?.type === 'JSXExpressionContainer' && val.expression.type === 'StringLiteral') {
        str = val.expression.value;
      }
      if (str === undefined || !/[A-Za-z]/.test(str)) return;
      edits.push({start: p.node.start, end: p.node.end, replacement: `placeholder={translate(${JSON.stringify(str)})}`});
    },
  });
  if (!edits.length) continue;
  edits.sort((a, b) => b.start - a.start);
  for (const e of edits) {
    code = code.slice(0, e.start) + e.replacement + code.slice(e.end);
  }
  if (!/from '[^']*lib\/i18n'/.test(code)) {
    let relImport = path.relative(path.dirname(file), path.join(ROOT, 'src/lib/i18n')).replace(/\\/g, '/');
    if (!relImport.startsWith('.')) relImport = './' + relImport;
    const importLine = `import {translate} from '${relImport}';`;
    // 插在最后一条 import 之后
    const importRe = /^import[\s\S]*?from\s+['"][^'"]+['"];?[ \t]*\r?\n/gm;
    let lastEnd = 0;
    let m;
    while ((m = importRe.exec(code))) lastEnd = m.index + m[0].length;
    code = code.slice(0, lastEnd) + importLine + '\n' + code.slice(lastEnd);
  }
  fs.writeFileSync(file, code);
  changed++;
  console.log(rel, edits.length);
}
console.log('changed files:', changed);
