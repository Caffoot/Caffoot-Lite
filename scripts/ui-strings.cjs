// Use the Acorn bundled with the workflow's Node 24. Fail closed if unavailable.
// Parse source as data. Never import or evaluate an application module.
const {parse} = require('internal/deps/acorn/acorn/dist/acorn');
const {source,slots,standards} = JSON.parse(require('node:fs').readFileSync(0, 'utf8'));
const comments = [];
const tree = parse(source, {ecmaVersion:'latest', sourceType:'module', locations:true, onComment:comments});
const strings = [];
if (standards) for (const comment of comments)
  strings.push({kind:'comment',line:comment.loc.start.line,text:comment.value});
const builders = new Set(['chartBox','card','field','button','badge','stockCard','stockField',
  'stockSelect','stockButton','staffField','sharedStaffField','departmentCard','dashboardCard',
  'renderCatalogueButton','deviceStorageField','serviceField','editorButton','openCatalogueModal','option']);
function record(node, kind, text) {
  strings.push({kind, line:node.loc.start.line, column:node.loc.start.column+1, text});
}
function template(node) {
  return node.quasis.map(part => part.value.cooked ?? part.value.raw).join('{{expression}}');
}
function label(node) {
  if (!node) return;
  if (node.type === 'ConditionalExpression') {
    label(node.consequent);
    label(node.alternate);
  } else if (node.type === 'BinaryExpression' && node.operator === '+') {
    label(node.left);
    label(node.right);
  } else if (typeof node.value === 'string') record(node, 'label', node.value);
  else if (node.type === 'TemplateLiteral') record(node, 'label', template(node));
  else record(node, 'review', 'computed label '+node.type+' '+source.slice(node.start,node.end).slice(0,90));
}
function visit(node, parent, owner, parameters = new Map(), uiTargets = new Set()) {
  if (!node?.type) return;
  if (standards) {
    if (['FunctionDeclaration','FunctionExpression','ArrowFunctionExpression'].includes(node.type))
      record(node,'definition',node.type==='FunctionDeclaration' ? node.id?.name || '' : '');
    if (['FunctionDeclaration','FunctionExpression','ClassDeclaration','ClassExpression','VariableDeclarator'].includes(node.type) && node.id?.type==='Identifier')
      record(node,'identifier',node.id.name);
    if (node.type==='CallExpression' && node.callee.property?.name==='setAttribute' &&
        ['aria-label','title'].includes(node.arguments[0]?.value))
      record(node,'review','accessible label or tooltip '+source.slice(node.start,node.end).slice(0,120));
  }
  if (node.type==='FunctionDeclaration') owner=node.id?.name;
  // Helpers named field/button use different argument orders in the preview
  // and settings closures. Resolve the visible parameter in the local scope.
  if (node.type==='Program' || node.type==='BlockStatement') {
    parameters=new Map(parameters);
    uiTargets=new Set(uiTargets);
    for (const statement of node.body) {
      for (const declaration of statement.declarations || [statement]) {
        const name=declaration.id?.name;
        const init=declaration.init;
        if (init?.type==='CallExpression' && init.callee.property?.name==='createElement' &&
            /^(button|h[1-6]|label|legend|summary|option)$/.test(init.arguments[0]?.value)) uiTargets.add(name);
        if (!builders.has(name)) continue;
        const params=(declaration.init || declaration).params;
        if (params) parameters.set(name,params.findIndex(p=>['label','title','text'].includes(p.name)));
      }
    }
  }
  const value = node.type === 'TemplateLiteral' ? template(node) : node.value;
  if (typeof value === 'string' && /<[a-z][\w-]*[\s>]/i.test(value)) {
    record(node,'html',value);
    // Keep alternatives in text nodes separate from technical attribute values.
    if (node.type==='TemplateLiteral') node.expressions.forEach((expression,index)=>{
      const before=node.quasis.slice(0,index+1).map(part=>part.value.raw).join('{{expression}}');
      if (expression.type==='ConditionalExpression' &&
          /<(button|label|summary|legend|th|h[1-6])(?:\s[^>]*)?>[^<]*$/i.test(before))
        label(expression);
    });
  }
  if (node.type === 'CallExpression' && builders.has(node.callee.name)) {
    const index=parameters.get(node.callee.name) ?? 0;
    if (index<0) record(node,'review','mapped value '+node.callee.name);
    else label(node.arguments[index]);
  }
  if (node.type==='NewExpression' && node.callee.name==='Option') label(node.arguments[0]);
  if (node.type==='CallExpression' && node.callee.name==='renderInterfaceTemplate') {
    const [key,values]=node.arguments;
    if (values?.type==='ArrayExpression') {
      for (const index of slots[key.value] || []) label(values.elements[index]);
    } else record(node,'review','computed template arguments');
  }
  if (node.type === 'Property' && ['label','buttonText','confirmLabel','cancelLabel','submitLabel','statusLabel','tabLabel','headingText','actionLabel'].includes(node.key.name ?? node.key.value)) {
    if (owner==='auditChanges' && node.key.name==='label' && parent.properties.some(p=>p.key?.name==='fields'))
      record(node,'review','historical audit metadata');
    else label(node.value);
  }
  if (node.type === 'AssignmentExpression' && ['textContent','innerText'].includes(node.left.property?.name)) {
    const target = source.slice(node.left.object.start,node.left.object.end);
    const destination=node.left.object;
    const selector=destination.type==='CallExpression' && destination.arguments[0]?.value;
    if (uiTargets.has(target) || /\.options\[/.test(target) ||
        (typeof selector==='string' && /^(h[1-6]|button|label|legend|summary)(?:$|[.#\s[:])/.test(selector)) ||
        /^(save|send|toggle|badge)$/.test(target) ||
        (!/subtitle/i.test(target) && /button|submit|heading|title|label|eyebrow/i.test(target))) label(node.right);
    else record(node,'review','DOM text destination '+target.slice(0,100));
  }
  for (const child of Object.values(node)) {
    if (Array.isArray(child)) child.forEach(item => visit(item, node, owner, parameters, uiTargets));
    else if (child?.type) visit(child, node, owner, parameters, uiTargets);
  }
}
visit(tree);
console.log(JSON.stringify(strings));
