import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'
import ts from 'typescript'
import React from 'react'
import * as jsx from 'react/jsx-runtime'
import { renderToStaticMarkup } from 'react-dom/server'

async function component(path, deps = {}) {
  const source = await readFile(new URL('../components/' + path, import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const exports = {}
  const modules = { 'react/jsx-runtime': jsx, react: React, ...deps }
  vm.runInNewContext(outputText, { exports, require(name) {
    if (!(name in modules)) throw Error('Unexpected dependency ' + name)
    return modules[name]
  } })
  return exports
}

const render = (component, props) => renderToStaticMarkup(React.createElement(component, props))
const content = await component('landing-v3/content.ts', { '@/lib/config': { MENTORSHIP_CONFIG: { price: 150 } } })
const reviews = await component('landing-v3/sections/review-rating.tsx', { '@/components/landing-v3/content': content })
const { Proof } = await component('landing-v3/sections/proof.tsx', { './review-rating': reviews })

test('dated fallback, zero reviews and fractional Whop ratings remain distinguishable', () => {
  const snapshot = render(Proof, { reviews: content.WHOP_FALLBACK })
  assert.match(snapshot, /Stand 25\.09\.2026/)
  assert.match(snapshot, /58 Bewertungen auf Whop/)
  assert.match(snapshot, /Bewertung 5,0 von 5 Sternen/)
  const fresh = render(Proof, { reviews: { count: 62, average: 4.64 } })
  assert.doesNotMatch(fresh, /Stand /)
  assert.match(fresh, /Bewertung 4,6 von 5 Sternen/)
  assert.match(fresh, /offset="60%"/)
  assert.match(fresh, /fill="url\(#proof-partial-star\)"/)
  assert.doesNotMatch(render(Proof, { reviews: { count: 0, average: 0 } }), /von 5 Sternen|class="stars"/)
  assert.equal(reviews.reviewLabel({ count: 1 }), '1 Bewertung auf Whop')
  assert.equal(reviews.reviewLabel({ count: 200 }), '200+ Bewertungen auf Whop')
})

test('the first chart step only reveals candles up to 10:26 and uses no remote media', async () => {
  const { LessonExample } = await component('landing-v3/client/lesson-example.tsx')
  const first = render(LessonExample, { onSlide() {} })
  assert.match(first, /Schritt 1 von 3/)
  assert.match(first, />10:26<\/text>/)
  assert.doesNotMatch(first, />10:28<|>10:30<|14\.614|<iframe|<canvas|<img|<video/)
  assert.match(first, /aria-live="polite"/)
  assert.match(first, /Originalfolie/)
})

test('module covers render deterministically and do not share gradient or clipping IDs', async () => {
  const { ModuleCover, splitModuleName } = await component('mentorship/module-cover.tsx')
  const motifs = ['foundation', 'structure', 'calendar', 'tape', 'zone', 'compass']
  const gallery = () => renderToStaticMarkup(React.createElement('div', null,
    motifs.map(motif => React.createElement(ModuleCover, { key: motif, seed: 'same-id', motif }))))
  const html = gallery()
  assert.equal(gallery(), html)
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1])
  assert.equal(new Set(ids).size, ids.length)
  for (const [, id] of html.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(id))
  assert.doesNotMatch(html, /NaN|undefined/)
  assert.equal(splitModuleName('03 - Liquidität').title, 'Liquidität')
  assert.equal(splitModuleName('12.02.2026 Rückblick').title, '12.02.2026 Rückblick')
})

test('checkout sends the original fields, requires unselected consent and restates the supplied price before payment', async () => {
  const { CheckoutStartForm } = await component('checkout/checkout-start-form.tsx', {
    '@/components/ui/button': { Button: ({ children, type }) => React.createElement('button', { type }, children) },
    '@/components/analytics/tracking': {},
    '@phosphor-icons/react/Lock': { LockIcon: () => null },
    '@phosphor-icons/react/SpinnerGap': { SpinnerGap: () => null },
  })
  const props = { src: 'lp3-hero', priceAmount: '145 €', termsVersion: 'test-version', consentText: 'Zustimmung', consentError: null }
  const html = render(CheckoutStartForm, props)
  assert.match(html, /<form [^>]*action="\/api\/checkout\/start" method="post"/)
  assert.match(html, /name="src" value="lp3-hero"/)
  assert.match(html, /name="terms_version" value="test-version"/)
  const checkbox = html.match(/<input [^>]*type="checkbox"[^>]+>/)?.[0] ?? ''
  assert.match(checkbox, /name="consent_early_start"/)
  assert.match(checkbox, /required=""/)
  assert.doesNotMatch(checkbox, /checked|aria-invalid/)
  assert.match(html, /145 € pro Monat.*<button type="submit">Weiter zur Zahlung/)
  assert.deepEqual([...html.matchAll(/href="([^"]+)"/g)].map(m => m[1]), ['/AGB', '/Widerruf', '/datenschutz'])
  const error = render(CheckoutStartForm, { ...props, consentError: 'Bitte prüfen.' })
  assert.match(error, /role="alert".*Bitte prüfen\..*type="checkbox"/)
  assert.match(error, /aria-invalid="true" aria-describedby="consent_early_start-error"/)
})
