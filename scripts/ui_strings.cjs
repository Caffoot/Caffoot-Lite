// Node 24 includes Acorn. Parse the application without executing it.
const {parse} = require('internal/deps/acorn/acorn/dist/acorn');
const source = require('node:fs').readFileSync(0, 'utf8');
const tree = parse(source, {ecmaVersion:'latest', sourceType:'module', locations:true});
const strings = [];
function record(node, kind, text) {
  strings.push({kind, line:node.loc.start.line, text});
}
function label(node) {
  if (!node) return;
  if (node.type === 'ConditionalExpression') {
    label(node.consequent);
    label(node.alternate);
  } else if (typeof node.value === 'string') record(node, 'label', node.value);
  else if (node.type === 'TemplateLiteral') record(node, 'label', template(node));
  else record(node, 'review', node.type);
}
function template(node) {
  return node.quasis.map(part => part.value.cooked ?? part.value.raw).join('{{expression}}');
}
function visit(node, parent) {
  if (!node?.type) return;
  const value = node.type === 'TemplateLiteral' ? template(node) : node.value;
  if (typeof value === 'string' && /<[a-z][\w-]*[\s>]/i.test(value)) record(node,'html',value);
  if (node.type === 'CallExpression' && ['chartBox','card'].includes(node.callee.name)) label(node.arguments[0]);
  if (node.type === 'Property' && ['label','buttonText','confirmLabel','cancelLabel','submitLabel'].includes(node.key.name)) {
    if (node.key.name === 'label' && parent.properties.some(p => p.key?.name === 'fields')) {
      record(node, 'review', 'record metadata');
    } else label(node.value);
  }
  if (node.type === 'AssignmentExpression' && node.left.property?.name === 'textContent') {
    const target = source.slice(node.left.start,node.left.end);
    if (!/subtitle/i.test(target) && /button|submit|heading|title|label/i.test(target)) label(node.right);
    else record(node,'review','textContent');
  }
  for (const child of Object.values(node)) {
    if (Array.isArray(child)) child.forEach(item => visit(item, node));
    else if (child?.type) visit(child, node);
  }
}
visit(tree);
console.log(JSON.stringify(strings));
