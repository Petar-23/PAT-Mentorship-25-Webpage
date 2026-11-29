import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { canPreviewSeeheimMeetup, SEEHEIM_MEETUP_PATH } from './seeheim-meetup.mjs'

test('requires a signed-in admin and a real preview or opted-in local build', () => {
  const preview = { userId: 'test-admin', isAdmin: true, vercelEnv: 'preview' }
  assert.equal(canPreviewSeeheimMeetup(preview), true)
  assert.equal(canPreviewSeeheimMeetup({ ...preview, userId: null }), false)
  assert.equal(canPreviewSeeheimMeetup({ ...preview, isAdmin: false }), false)
  assert.equal(canPreviewSeeheimMeetup({ ...preview, vercelEnv: 'production', localPreview: '1' }), false)
  assert.equal(canPreviewSeeheimMeetup({ ...preview, vercelEnv: 'production', nodeEnv: 'development', localPreview: '1' }), false)
  assert.equal(canPreviewSeeheimMeetup({ ...preview, vercelEnv: undefined, nodeEnv: 'production', localPreview: '1' }), false)
  assert.equal(canPreviewSeeheimMeetup({ ...preview, vercelEnv: undefined, nodeEnv: 'development' }), false)
  assert.equal(canPreviewSeeheimMeetup({ ...preview, vercelEnv: undefined, nodeEnv: 'development', localPreview: '1' }), true)
})

test('dashboard and direct event page both gate the preview; ticket has no payment action', () => {
  const source = (path) => readFileSync(new URL('..' + path, import.meta.url), 'utf8')
  const dashboard = source('/app/mentorship/page.tsx')
  const details = source(SEEHEIM_MEETUP_PATH.replace('/mentorship/', '/app/mentorship/') + '/page.tsx')
  const ui = source('/components/mentorship/seeheim-meetup.tsx')
  assert.match(dashboard, /showMeetup = canPreviewSeeheimMeetup/)
  assert.match(dashboard, /meetup=\{showMeetup \? <SeeheimMeetupCard/)
  assert.match(details, /if \(!canPreviewSeeheimMeetup\([\s\S]+?\)\) notFound\(\)/)
  assert.match(ui, /<button [^>]*\bdisabled\b[^>]*>\s*Ticket buchen/)
  assert.doesNotMatch(ui, /checkout|<form|onClick/i)
})
