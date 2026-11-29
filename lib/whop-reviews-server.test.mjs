import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'

const asModule = (code) => 'data:text/javascript;base64,' + Buffer.from(stripTypeScriptTypes(code)).toString('base64')
const serverSource = await readFile(new URL('./whop-reviews-server.ts', import.meta.url), 'utf8')
const serverModule = asModule(serverSource.replace("import 'server-only'", ''))
const { getWhopReviewSummary } = await import(serverModule)
const routeSource = await readFile(new URL('../app/api/whop/reviews/route.ts', import.meta.url), 'utf8')
const { GET } = await import(asModule(routeSource
  .replace("import { NextResponse } from 'next/server'", 'const NextResponse = Response')
  .replace("'@/lib/whop-reviews-server'", JSON.stringify(serverModule))))

const entry = (id, stars = 5) => ({
  id: 'rev_' + id, status: 'published', stars,
  description: 'Helpful', user: { name: 'Test Reviewer' }, created_at: '2026-11-01T00:00:00Z',
})
const page = (data, cursor = null, extra = {}) => Response.json({
  data, page_info: { has_next_page: cursor !== null, end_cursor: cursor, ...extra },
})
const req = (query = '?summary=1') => new Request('https://example.test/api/whop/reviews' + query)

function setup(t, response, env = {}) {
  const old = { ...process.env }
  for (const key of ['WHOP_API_KEY', 'WHOP_ACCOUNT_ID', 'WHOP_STORE_ID', 'WHOP_PRODUCT_ID']) delete process.env[key]
  Object.assign(process.env, { WHOP_API_KEY: 'fixture-token', WHOP_PRODUCT_ID: 'prod_fixture', ...env })
  t.after(() => {
    for (const key of ['WHOP_API_KEY', 'WHOP_ACCOUNT_ID', 'WHOP_STORE_ID', 'WHOP_PRODUCT_ID']) {
      if (old[key] === undefined) delete process.env[key]
      else process.env[key] = old[key]
    }
  })
  return t.mock.method(globalThis, 'fetch', response)
}

test('public summary and landing include reviews beyond the first 50', async (t) => {
  const initial = Array.from({ length: 50 }, (_, id) => entry(id))
  const tail = Array.from({ length: 8 }, (_, id) => entry(50 + id, 4))
  const fetch = setup(t, async (url, options) => {
    const { searchParams } = new URL(url)
    assert.equal(new URL(url).pathname, '/api/v1/reviews')
    assert.equal(searchParams.get('account_id'), 'biz_fixture')
    assert.equal(searchParams.has('product_id'), false)
    assert.equal(searchParams.get('first'), '50')
    assert.equal(options.headers.Authorization, 'Bearer fixture-token')
    if (searchParams.has('after')) {
      assert.equal(searchParams.get('after'), 'second-page')
      assert.equal(searchParams.has('include_total_count'), false)
      return page(tail)
    }
    assert.equal(searchParams.get('include_total_count'), 'true')
    return page(initial, 'second-page', { total_count: 58, total_count_capped: false })
  }, { WHOP_STORE_ID: 'biz_fixture' })
  const result = await GET(req('?summary=1&limit=1'))
  assert.equal(result.status, 200)
  const expected = { count: 58, average: 282 / 58 }
  assert.deepEqual(await result.json(), { source: 'whop', ...expected })
  assert.deepEqual(await getWhopReviewSummary({ revalidate: 3600 }), expected)
  assert.equal(fetch.mock.callCount(), 4)
})

test('product-scoped listing respects limit and normalizes only public reviews', async (t) => {
  const fetch = setup(t, async (url) => {
    const { searchParams } = new URL(url)
    assert.equal(searchParams.get('product_id'), 'prod_fixture')
    assert.equal(searchParams.has('include_total_count'), false)
    return page([{ ...entry('hidden'), status: 'hidden' }, entry(1, 4), entry(2)], 'next')
  }, { WHOP_STORE_ID: 'not-a-v1-account-id' })
  const result = await GET(req('?limit=1'))
  assert.deepEqual(await result.json(), {
    source: 'whop', count: 1, average: 4,
    reviews: [{
      id: 'rev_1', rating: 4, title: null, body: 'Helpful', author: 'Test Reviewer',
      createdAt: '2026-11-01T00:00:00Z', source: 'whop',
    }],
  })
  assert.equal(fetch.mock.callCount(), 1)
})

test('summary deduplicates and does not report a capped provider total', async (t) => {
  setup(t, async (url) => new URL(url).searchParams.has('after')
    ? page([entry(1), entry(2, 3)])
    : page([entry(1)], 'next', { total_count: 999, total_count_capped: true }))
  assert.deepEqual(await getWhopReviewSummary({ revalidate: 300 }), { count: 2, average: 4 })
})

test('known empty scope returns zero without inventing ratings', async (t) => {
  setup(t, async () => page([], null, { total_count: 0, total_count_capped: false }))
  assert.deepEqual(await getWhopReviewSummary({ revalidate: 300 }), { count: 0, average: 0 })
})

test('upstream failure after the first page is not a public partial success', async (t) => {
  setup(t, async (url) => new URL(url).searchParams.has('after')
    ? new Response('private provider diagnostic', { status: 403 })
    : page([entry(1)], 'next'))
  const response = await GET(req('?summary=1&debug=1'))
  assert.equal(response.status, 502)
  assert.deepEqual(await response.json(), { error: 'Whop Reviews konnten nicht geladen werden.' })
  assert.equal(await getWhopReviewSummary({ revalidate: 300 }), null)
})

test('repeated cursor, missing cursor and count mismatch cannot masquerade as success', async (t) => {
  let response = () => page([entry(1)], 'same')
  setup(t, async () => response())
  assert.equal(await getWhopReviewSummary({ revalidate: 300 }), null)
  response = () => Response.json({ data: [entry(1)], page_info: { has_next_page: true } })
  assert.equal(await getWhopReviewSummary({ revalidate: 300 }), null)
  response = () => page([entry(1)], null, { total_count: 2, total_count_capped: false })
  assert.equal(await getWhopReviewSummary({ revalidate: 300 }), null)
})

test('missing scope does not read the token owner’s default account', async (t) => {
  const fetch = setup(t, async () => page([]), { WHOP_PRODUCT_ID: '' })
  assert.equal((await GET(req())).status, 503)
  assert.equal(await getWhopReviewSummary({ revalidate: 300 }), null)
  assert.equal(fetch.mock.callCount(), 0)
})

test('whole-request timeout returns a public 504 without a partial result', async (t) => {
  const controller = new AbortController()
  const timeout = t.mock.method(AbortSignal, 'timeout', () => controller.signal)
  setup(t, async (url, { signal }) => {
    assert.equal(signal, controller.signal)
    if (!new URL(url).searchParams.has('after')) return page([entry(1)], 'next')
    controller.abort(new DOMException('fixture timeout', 'TimeoutError'))
    throw signal.reason
  })
  const response = await GET(req())
  assert.equal(response.status, 504)
  assert.deepEqual(await response.json(), { error: 'Whop Reviews konnten nicht geladen werden.' })
  assert.equal(timeout.mock.callCount(), 1)
})
