import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'

async function load(path) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8')
  return 'data:text/javascript;base64,' + Buffer.from(stripTypeScriptTypes(source)).toString('base64')
}

const resourceModule = await load('./device-resources.ts')
const { shouldConserveResources } = await import(resourceModule)

test('motion, video autoplay and prefetch share the same device and network preferences', () => {
  assert.equal(shouldConserveResources({}), false)
  assert.equal(shouldConserveResources({ hardwareConcurrency: 8, deviceMemory: 4, connection: { effectiveType: '4g' } }), false)
  for (const hints of [
    { deviceMemory: 1 }, { hardwareConcurrency: 2 },
    { connection: { saveData: true } }, { connection: { effectiveType: '2g' } },
    { connection: { effectiveType: 'slow-2g' } },
  ]) assert.equal(shouldConserveResources(hints), true)
})

test('glass keeps ordinary controls on small screens, when motion is reduced and when graphics APIs are missing', async () => {
  const source = await readFile(new URL('../components/liquid-glass/glass-capabilities.ts', import.meta.url), 'utf8')
  const code = stripTypeScriptTypes(source.replace('@/lib/device-resources', resourceModule))
  const { canRenderGlass, staticControlsQuery } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))
  assert.match(staticControlsQuery, /max-width: 639px/)
  assert.match(staticControlsQuery, /prefers-reduced-motion: reduce/)
  assert.match(staticControlsQuery, /prefers-reduced-transparency: reduce/)
  assert.match(staticControlsQuery, /forced-colors: active/)
  assert.equal(canRenderGlass(), false)
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  try {
    Object.defineProperty(globalThis, 'navigator', { value: { hardwareConcurrency: 6 }, configurable: true })
    globalThis.window = { matchMedia: () => ({ matches: false }), ResizeObserver: class {}, IntersectionObserver: class {} }
    assert.equal(canRenderGlass(), false)
    window.WebGL2RenderingContext = class {}
    assert.equal(canRenderGlass(), true)
    window.matchMedia = () => ({ matches: true })
    assert.equal(canRenderGlass(), false)
  } finally {
    delete globalThis.window
    if (original) Object.defineProperty(globalThis, 'navigator', original)
    else delete globalThis.navigator
  }
})

test('checking the optional renderer needs one reusable context and rejects a synchronous shader backend', async () => {
  const source = await readFile(new URL('../components/liquid-glass/glass-capabilities.ts', import.meta.url), 'utf8')
  const code = stripTypeScriptTypes(source.replace('@/lib/device-resources', resourceModule))
  const url = 'data:text/javascript;base64,' + Buffer.from(code).toString('base64')
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  try {
    Object.defineProperty(globalThis, 'navigator', { value: { hardwareConcurrency: 8 }, configurable: true })
    let simplified = false
    globalThis.window = { matchMedia: () => ({ matches: simplified }), WebGL2RenderingContext: class {}, ResizeObserver: class {}, IntersectionObserver: class {} }
    for (const mode of ['unavailable', 'denied', 'blocking', 'parallel']) {
      let attempts = 0
      const gl = { isContextLost: () => false, getExtension: extension => mode === 'parallel' && extension === 'KHR_parallel_shader_compile' }
      globalThis.document = { createElement: () => ({ getContext: () => {
        attempts++
        if (mode === 'denied') throw Error('context disabled')
        return mode === 'unavailable' ? null : gl
      } }) }
      const { getGlassContext } = await import(url + '#' + mode)
      const expected = mode === 'parallel' ? gl : null
      assert.equal(getGlassContext(), expected)
      assert.equal(getGlassContext(), expected)
      simplified = true
      assert.equal(getGlassContext(), null)
      simplified = false
      assert.equal(attempts, 1)
    }
  } finally {
    delete globalThis.window
    delete globalThis.document
    if (original) Object.defineProperty(globalThis, 'navigator', original)
    else delete globalThis.navigator
  }
})

test('glass shares one in-flight program, checks completion before LINK_STATUS and falls back when linking fails', async () => {
  const source = await readFile(new URL('../components/liquid-glass/engine.ts', import.meta.url), 'utf8')
  const mock = 'const canRenderGlass = () => true, getGlassContext = () => window.testGl'
  const code = stripTypeScriptTypes(source.replace(/^import .* from '\.\/glass-capabilities'$/m, mock))
  const engine = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))
  const checks = []
  let programs = 0
  const gl = {
    LINK_STATUS: 1,
    isContextLost: () => false,
    createShader: () => ({}), shaderSource() {}, compileShader() {}, attachShader() {}, linkProgram() {},
    createProgram: () => ({ id: ++programs }),
    getExtension: () => ({ COMPLETION_STATUS_KHR: 2 }),
    getProgramParameter(_, flag) {
      checks.push(flag)
      return flag === 2 && checks.length > 1
    },
    getShaderParameter: () => true,
  }
  globalThis.window = { testGl: gl, setTimeout }
  try {
    const first = engine.prepareGlassEngine()
    assert.equal(first, engine.prepareGlassEngine())
    assert.equal(engine.getGlassEngine(), null)
    assert.deepEqual(checks, [2])
    assert.equal(await first, null)
    assert.equal(programs, 1)
    assert.deepEqual(checks, [2, 2, 1])
  } finally {
    delete globalThis.window
  }
})
