import { NextResponse } from 'next/server'
import { averageRating, fetchWhopReviews, getWhopApiConfig } from '@/lib/whop-reviews-server'

export const revalidate = 300
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const { apiKey, scope } = getWhopApiConfig()
  if (!apiKey || !scope) {
    return NextResponse.json({ error: 'Whop Reviews sind nicht konfiguriert.' }, { status: 503 })
  }

  const { searchParams } = new URL(request.url)
  const summaryOnly = ['1', 'true'].includes(searchParams.get('summary') ?? '')
  const rawLimit = searchParams.get('limit') || searchParams.get('max')
  const limit = Math.min(Math.max(Number.parseInt(rawLimit ?? '200', 10) || 200, 1), 200)
  const per = Math.min(Math.max(Number.parseInt(searchParams.get('per') ?? '50', 10) || 50, 1), 50)
  const result = await fetchWhopReviews({
    apiKey, scope, limit: summaryOnly ? undefined : limit, per, revalidate,
  })

  if (!result.ok) {
    return NextResponse.json(
      { error: 'Whop Reviews konnten nicht geladen werden.' },
      { status: result.reason === 'timeout' ? 504 : 502 },
    )
  }

  const response = NextResponse.json({
    source: 'whop',
    count: result.reviews.length,
    average: averageRating(result.reviews),
    ...(summaryOnly ? {} : { reviews: result.reviews }),
  })
  response.headers.set('Cache-Control', 'public, max-age=300, s-maxage=300, stale-while-revalidate=3600')
  return response
}
