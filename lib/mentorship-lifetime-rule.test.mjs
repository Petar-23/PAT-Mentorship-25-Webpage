import test from 'node:test'
import assert from 'node:assert/strict'
import {
  LIFETIME_JOINED_BEFORE,
  evaluateLifetimeAccess,
  isWithinContentCutoff,
  monthsCoveredByPayment,
} from './mentorship-lifetime-rule.mjs'

function monthly(startIso, count, overrides = {}) {
  const payments = []
  const start = new Date(startIso)
  for (let i = 0; i < count; i++) {
    const periodStart = new Date(start)
    periodStart.setUTCMonth(start.getUTCMonth() + i)
    const periodEnd = new Date(start)
    periodEnd.setUTCMonth(start.getUTCMonth() + i + 1)
    payments.push({ paidAt: periodStart, periodStart, periodEnd, amount: 9700, ...overrides })
  }
  return payments
}

test('12 bezahlte Monate vor dem Stichtag: dauerhafter Zugang bis Ende der letzten Periode', () => {
  const result = evaluateLifetimeAccess({ payments: monthly('2025-01-15T10:00:00Z', 12) })
  assert.equal(result.eligible, true)
  assert.equal(result.paidMonths, 12)
  assert.equal(result.firstPaidAt.toISOString(), '2025-01-15T10:00:00.000Z')
  assert.equal(result.contentCutoff.toISOString(), '2026-01-15T10:00:00.000Z')
})

test('11 Monate reichen nicht', () => {
  const result = evaluateLifetimeAccess({ payments: monthly('2025-01-15T10:00:00Z', 11) })
  assert.equal(result.eligible, false)
  assert.equal(result.reason, 'not-enough-months')
  assert.equal(result.paidMonths, 11)
})

test('Monate mit Pause dazwischen werden zusammengezählt', () => {
  const payments = [...monthly('2025-01-01T10:00:00Z', 6), ...monthly('2026-03-01T10:00:00Z', 6)]
  const result = evaluateLifetimeAccess({ payments })
  assert.equal(result.eligible, true)
  assert.equal(result.paidMonths, 12)
  assert.equal(result.contentCutoff.toISOString(), '2026-09-01T10:00:00.000Z')
})

test('Einstieg nach dem Stichtag: kein dauerhafter Zugang, auch nach 12 Monaten', () => {
  const result = evaluateLifetimeAccess({ payments: monthly('2026-07-20T10:00:00Z', 12) })
  assert.equal(result.eligible, false)
  assert.equal(result.reason, 'joined-after-promise')
})

test('Einstieg am letzten Tag mit Versprechen zählt noch', () => {
  const result = evaluateLifetimeAccess({ payments: monthly('2026-07-10T21:00:00Z', 12) })
  assert.ok(new Date('2026-07-10T21:00:00Z') < LIFETIME_JOINED_BEFORE)
  assert.equal(result.eligible, true)
})

test('ohne Stichtag (joinedBefore null) gilt die Regel für alle', () => {
  const result = evaluateLifetimeAccess({ payments: monthly('2026-08-01T10:00:00Z', 12), joinedBefore: null })
  assert.equal(result.eligible, true)
})

test('0-€-Rechnungen und erstattete Zahlungen zählen nicht', () => {
  const payments = [
    ...monthly('2025-01-01T10:00:00Z', 10),
    ...monthly('2025-11-01T10:00:00Z', 1, { amount: 0 }),
    ...monthly('2025-12-01T10:00:00Z', 1, { refunded: true }),
  ]
  const result = evaluateLifetimeAccess({ payments })
  assert.equal(result.paidMonths, 10)
  assert.equal(result.eligible, false)
})

test('Jahresrechnung zählt als 12 Monate', () => {
  const payments = [
    {
      paidAt: new Date('2025-02-01T10:00:00Z'),
      periodStart: new Date('2025-02-01T10:00:00Z'),
      periodEnd: new Date('2026-02-01T10:00:00Z'),
      amount: 99700,
    },
  ]
  assert.equal(monthsCoveredByPayment(payments[0]), 12)
  assert.equal(evaluateLifetimeAccess({ payments }).eligible, true)
})

test('PayPal-Zahlungen ohne Periode zählen je einen Monat, Cutoff = letzte Zahlung + 1 Monat', () => {
  const payments = Array.from({ length: 12 }, (_, i) => ({
    paidAt: new Date(Date.UTC(2024, 10 + i, 5, 9)),
    amount: 97,
  }))
  const result = evaluateLifetimeAccess({ payments })
  assert.equal(result.eligible, true)
  assert.equal(result.paidMonths, 12)
  assert.equal(result.contentCutoff.toISOString(), '2025-11-05T09:00:00.000Z')
})

test('keine Zahlungen', () => {
  assert.equal(evaluateLifetimeAccess({ payments: [] }).reason, 'no-payments')
})

test('Inhalte nach dem Cutoff sind ausgeblendet, ohne Cutoff ist alles sichtbar', () => {
  const cutoff = new Date('2026-01-15T10:00:00Z')
  assert.equal(isWithinContentCutoff(new Date('2026-01-10T00:00:00Z'), cutoff), true)
  assert.equal(isWithinContentCutoff('2026-01-15T10:00:00.000Z', cutoff), true)
  assert.equal(isWithinContentCutoff(new Date('2026-02-01T00:00:00Z'), cutoff), false)
  assert.equal(isWithinContentCutoff(new Date('2030-01-01T00:00:00Z'), null), true)
  assert.equal(isWithinContentCutoff('kaputt', cutoff), false)
})
