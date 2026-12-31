// 从源码中提取候选的界面英文文案，供人工翻译。
// 用法: node scripts/i18n/extract.mjs > /tmp/strings.json
import fs from 'node:fs';
import path from 'node:path';
import {parse} from '@babel/parser';
import _traverse from '@babel/traverse';

const traverse = _traverse.default ?? _traverse;

const ROOT = path.resolve(import.meta.dirname, '../..');
const SRC = path.join(ROOT, 'src');

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    if (st.isDirectory()) {
      if (name === '__tests__' || name === 'sandbox') continue;
      walk(full, out);
    } else if (/\.(tsx|ts)$/.test(name) && !name.endsWith('.d.ts')) {
      out.push(full);
    }
  }
  return out;
}

const UI_ATTRS = new Set([
  'title',
  'description',
  'label',
  'placeholder',
  'message',
  'accessibilityLabel',
  'accessibilityHint',
  'confirmText',
  'cancelText',
  'subtitle',
  'hint',
  'emptyText',
  'text',
  'headerTitle',
  'tooltip',
  'prompt',
  'summary',
]);

// 明显不是界面文案的字符串
const TECH_RE = /^(?:[a-z0-9]+[-_/.:][a-z0-9\-_/.:]*|https?:\/\/|\/|#|rgba?\(|#[0-9a-f]{3,8}$)/i;
const NOISE_WORDS = new Set([
  'GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS',
  'UTF-8', 'ASCII', 'HTTP', 'HTTPS', 'JSON', 'MMKV', 'React', 'Native',
]);
const NON_UI_ATTRS = new Set([
  'className', 'style', 'testID', 'accessibilityRole', 'role', 'name',
  'icon', 'type', 'variant', 'mode', 'value', 'key', 'id', 'color',
  'source', 'uri', 'href', 'fontFamily', 'align', 'position',
]);

function looksLikeUiText(s) {
  const t = s.trim();
  if (t.length < 2 || t.length > 400) return false;
  if (!/[A-Za-z]/.test(t)) return false;
  if (!/^[A-Za-z0-9]/.test(t)) return false;
  if (/^[\w.-]+@[\w.-]+$/.test(t)) return false;
  if (/^[a-z0-9]+([A-Z][a-z0-9]+)+$/.test(t)) return false; // camelCase 标识符
  if (/^[a-z0-9]+(_[a-z0-9]+)+$/.test(t)) return false; // snake_case 标识符
  if (/^[a-z][a-z0-9]*(-[a-z0-9]+)+$/.test(t)) return false; // kebab-case 标识符/图标名
  if (/^[A-Z][A-Z0-9_]+$/.test(t)) return NOISE_WORDS.has(t);
  if (TECH_RE.test(t)) return false;
  if (/\n|\t/.test(t)) return false;
  if (/^[0-9.,%:+\- ]+$/.test(t)) return false;
  // 单个小写单词多半是枚举值
  if (/^[a-z]+$/.test(t)) return false;
  // 看起来像文件路径/扩展名
  if (/\.(?:tsx?|jsx?|json|png|jpg|svg|mp4|mkv|m3u8)$/i.test(t)) return false;
  return true;
}

function normalizeJsxText(raw) {
  return raw.replace(/\s+/g, ' ').trim();
}

const results = [];
const templates = new Set();

for (const file of walk(SRC)) {
  const code = fs.readFileSync(file, 'utf8');
  console.log;
  let ast;
  try {
    ast = parse(code, {
      sourceType: 'module',
      plugins: ['typescript', 'jsx'],
      errorRecovery: true,
    });
  } catch {
    continue;
  }
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const add = (kind, text, line, extra = {}) => {
    results.push({file: rel, kind, line, text, ...extra});
  };

  traverse(ast, {
    JSXText(p) {
      const text = normalizeJsxText(p.node.value);
      if (text && /[A-Za-z]/.test(text)) {
        add('jsx', text, p.node.loc?.start.line ?? 0);
      }
    },
    JSXExpressionContainer(p) {
      const parent = p.parentPath?.node;
      if (parent?.type !== 'JSXElement') return;
      const expr = p.node.expression;
      if (expr.type === 'StringLiteral' && looksLikeUiText(expr.value)) {
        add('jsx-expr', expr.value, expr.loc?.start.line ?? 0);
      } else if (expr.type === 'TemplateLiteral' && expr.expressions.length === 0) {
        const cooked = expr.quasis.map(q => q.value.cooked).join('');
        if (looksLikeUiText(cooked)) add('jsx-expr', cooked, expr.loc?.start.line ?? 0);
      }
    },
    JSXAttribute(p) {
      const name = p.node.name.type === 'JSXIdentifier' ? p.node.name.name : '';
      if (NON_UI_ATTRS.has(name)) return;
      const val = p.node.value;
      let text;
      if (val?.type === 'StringLiteral') text = val.value;
      else if (val?.type === 'JSXExpressionContainer') {
        const e = val.expression;
        if (e.type === 'StringLiteral') text = e.value;
        else if (e.type === 'TemplateLiteral' && e.expressions.length === 0) {
          text = e.quasis.map(q => q.value.cooked).join('');
        }
      }
      if (text == null) return;
      if (!UI_ATTRS.has(name) && !looksLikeUiText(text)) return;
      if (!looksLikeUiText(text)) return;
      add('attr:' + name, text, p.node.loc?.start.line ?? 0);
    },
    StringLiteral(p) {
      // 仅收集对象属性值 / 调用参数 / 数组元素等位置中像 UI 文案的字符串
      const parent = p.parentPath?.node;
      if (!parent) return;
      if (parent.type === 'JSXAttribute' || parent.type === 'ImportDeclaration' ||
          parent.type === 'ExportDeclaration' || parent.type === 'CallExpression' && false) return;
      if (parent.type === 'TSLiteralType') return;
      const t = p.node.value;
      if (!looksLikeUiText(t)) return;
      // 过滤掉对象 key 位置
      if ((parent.type === 'ObjectProperty' || parent.type === 'Property') && parent.key === p.node && !parent.computed) return;
      // 过滤 className / style 值（对象里 style 属性）
      if ((parent.type === 'ObjectProperty' || parent.type === 'Property') &&
          parent.key?.type === 'Identifier' && NON_UI_ATTRS.has(parent.key.name)) return;
      let prop;
      if ((parent.type === 'ObjectProperty' || parent.type === 'Property') && !parent.computed) {
        prop = parent.key.type === 'Identifier' ? parent.key.name
          : parent.key.type === 'StringLiteral' ? parent.key.value : undefined;
      }
      // 跳过日志 / 错误对象 / 测试等开发者字符串
      let logLike = false;
      const call = p.findParent(q => q.isCallExpression() || q.isNewExpression());
      if (call) {
        const callee = call.node.callee;
        const name = callee.type === 'Identifier' ? callee.name
          : callee.type === 'MemberExpression' && callee.property.type === 'Identifier' ? callee.property.name
          : '';
        if (/^(console|log|logger|warn|warning|error|debug|info|track|report|record|capture|assert|describe|test|it|expect|fail)$/i.test(name) ||
            callee.type === 'Identifier' && /Error$/.test(callee.name)) {
          logLike = true;
        }
      }
      if (/^[A-Z][A-Za-z0-9]*(Error|Exception)$/.test(t)) logLike = true;
      if (/^(mutation|query)\s*[({]/.test(t) || /\{\s*[a-zA-Z]+\s*\(/.test(t)) logLike = true;
      if (logLike) return;
      add('str', t, p.node.loc?.start.line ?? 0, prop ? {prop} : {});
    },
    TemplateLiteral(p) {
      if (p.node.expressions.length === 0) return;
      const raw = p.node.quasis.map(q => q.value.cooked).join('${}');
      if (!looksLikeUiText(raw.replace(/\$\{\}/g, 'X'))) return;
      // 至少包含两个英文单词才当作可翻译模板
      if (!/[A-Za-z]{2,}.*[A-Za-z]{2,}/.test(raw.replace(/\$\{\}/g, ' '))) return;
      templates.add(raw);
      add('template', p.node.quasis.map(q => q.value.cooked).join('${}'), p.node.loc?.start.line ?? 0);
    },
  });
}

const unique = new Map();
for (const r of results) {
  if (!unique.has(r.text)) unique.set(r.text, {text: r.text, kinds: {}, files: [], props: []});
  const u = unique.get(r.text);
  const k = r.kind.split(':')[0];
  u.kinds[k] = (u.kinds[k] || 0) + 1;
  if (u.files.length < 3 && !u.files.includes(r.file)) u.files.push(r.file);
  if (r.prop && !u.props.includes(r.prop) && u.props.length < 8) u.props.push(r.prop);
}
const list = [...unique.values()].sort((a, b) => b.kinds.str + b.kinds.attr + b.kinds.jsx - (a.kinds.str + a.kinds.attr + a.kinds.jsx));
const OUT = process.argv[2] || path.join(ROOT, 'scripts/i18n/strings.json');
fs.writeFileSync(OUT, JSON.stringify({unique: list, templates: [...templates]}, null, 1));
console.error(`total occurrences: ${results.length}, unique: ${list.length}, templates: ${templates.size}`);
