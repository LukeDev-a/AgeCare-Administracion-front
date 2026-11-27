const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

function load(path, deps, extra = {}) {
  const scope = { exports: {}, require: name => deps[name] ?? require(name), URLSearchParams, AbortController,
    FormData: class { constructor(values) { this.values = values; } get(key) { return this.values[key]; } }, ...extra };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, scope);
  return scope.exports;
}

test('encuesta usa cuerpo público sin token en URL ni cliente autenticado', async () => {
  const calls = [];
  const publicClient = load('src/api/accountAccess.ts', { './client': { API_BASE_URL: 'http://api',
    apiFetch: () => { throw Error('No debe usar sesión administrativa'); },
    publicFetch: async (url, options) => { calls.push({ url, options }); return new Response('{}'); },
  } });
  const api = load('src/api/supportSurvey.ts', { './accountAccess': publicClient });
  await api.inspectSupportSurvey('opaque-test-token');
  await api.answerSupportSurvey({ token: 'opaque-test-token', score: 5, resolution: 'yes' });
  assert.deepEqual(calls.map(call => call.url), ['http://api/support/surveys/inspect', 'http://api/support/surveys/answer']);
  assert.ok(calls.every(call => call.options.cache === 'no-store' && !call.url.includes('opaque-test-token')));
  assert.equal(JSON.parse(calls[1].options.body).score, 5);
});

test('formulario elimina token de la dirección y evita envíos simultáneos', async () => {
  let cursor = 0, finish, attempts = 0;
  const states = [], effects = [], paths = [];
  const hooks = { ...React,
    useState(initial) { const i = cursor++; if (!(i in states)) states[i] = typeof initial === 'function' ? initial() : initial;
      return [states[i], next => { states[i] = typeof next === 'function' ? next(states[i]) : next; }]; },
    useRef(initial) { const i = cursor++; if (!(i in states)) states[i] = { current: initial }; return states[i]; },
    useEffect(fn) { effects.push(fn); },
  };
  const { SupportSurveyPage } = load('src/pages/acceso/SupportSurveyPage.tsx', { react: hooks,
    '../../components/ThemeToggle': { ThemeToggle: () => null },
    '../../api/supportSurvey': {
      inspectSupportSurvey: async () => ({ number: 100, expires_at: '2026-12-01', answered: false }),
      answerSupportSurvey: async () => { attempts++; return new Promise(resolve => { finish = resolve; }); },
    },
  }, { window: { location: { hash: '#token=opaque-token', pathname: '/encuesta-soporte' }, history: { replaceState: (_a, _b, path) => paths.push(path) } } });
  function tree() { cursor = 0; return SupportSurveyPage(); }
  function find(node, predicate) {
    if (!node || typeof node !== 'object') return undefined;
    if (Array.isArray(node)) return node.map(child => find(child, predicate)).find(Boolean);
    return predicate(node) ? node : find(node.props?.children, predicate);
  }
  tree(); effects.splice(0).forEach(fn => fn()); await new Promise(setImmediate);
  assert.deepEqual(paths, ['/encuesta-soporte']);
  find(tree(), node => node.props?.name === 'score' && node.props.value === 5).props.onChange({ target: { value: '5' } });
  assert.match(renderToStaticMarkup(tree()), /Muy satisfecho/);
  assert.equal(find(tree(), node => node.type === 'textarea').props.maxLength, 1000);
  const event = { preventDefault() {}, currentTarget: { resolution: 'yes', comment: 'Atención clara' } };
  const pending = find(tree(), node => node.type === 'form').props.onSubmit(event);
  await find(tree(), node => node.type === 'form').props.onSubmit(event);
  assert.equal(attempts, 1);
  assert.equal(find(tree(), node => node.type === 'fieldset').props.disabled, true);
  finish(); await pending;
  assert.match(renderToStaticMarkup(tree()), /Tu respuesta quedó registrada/);
  assert.equal(find(tree(), node => node.type === 'form'), undefined);
});
