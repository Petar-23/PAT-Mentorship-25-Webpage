import test from 'node:test'
import assert from 'node:assert/strict'
import {
  LIFETIME_JOINED_BEFORE,
  cohortFor,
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
    payments.push({ paidAt: periodStart, periodStart, periodEnd, amount: 15000, ...overrides })
  }
  return payments
}

const iso = (date) => date.toISOString()

test('gilt für alle: kein Stichtag', () => {
  assert.equal(LIFETIME_JOINED_BEFORE, null)
})

test('Jahrgänge: M26 läuft 01.03.2026 bis 01.03.2027, danach geht es jährlich weiter', () => {
  const m26 = cohortFor(new Date('2026-11-30T12:00:00Z'))
  assert.equal(m26.id, 'M26')
  assert.equal(iso(m26.end), '2027-02-28T23:00:00.000Z')
  const m27 = cohortFor(new Date('2027-06-01T12:00:00Z'))
  assert.equal(m27.id, 'M27')
  assert.equal(iso(m27.end), '2028-02-29T23:00:00.000Z')
  assert.equal(cohortFor(new Date('2025-06-01T12:00:00Z')).id, 'M25')
  assert.equal(cohortFor(new Date('2023-06-01T12:00:00Z')).id, 'M24')
})

test('12 Monate im M26: Inhalte des ganzen Jahrgangs bleiben, auch die nach der Kündigung', () => {
  const result = evaluateLifetimeAccess({ payments: monthly('2026-03-05T10:00:00Z', 12) })
  assert.equal(result.eligible, true)
  assert.equal(result.paidMonths, 12)
  assert.equal(result.cohort, 'M26')
  // Letzte bezahlte Periode endet 05.03.2027, also später als der Jahrgang: das spätere Datum zählt.
  assert.equal(iso(result.contentCutoff), '2027-03-05T10:00:00.000Z')
})

test('Jahrgang entscheidet nach dem 12. bezahlten Monat, Cutoff = Ende dieses Jahrgangs', () => {
  // Einstieg Juli 2025 (M25), 12. Monat ist Juni 2026 -> M26, Inhalte bis Ende M26.
  const result = evaluateLifetimeAccess({ payments: monthly('2025-07-10T10:00:00Z', 12) })
  assert.equal(result.cohort, 'M26')
  assert.equal(iso(result.contentCutoff), '2027-02-28T23:00:00.000Z')
})

test('11 Monate reichen nicht', () => {
  const result = evaluateLifetimeAccess({ payments: monthly('2026-01-15T10:00:00Z', 11) })
  assert.equal(result.eligible, false)
  assert.equal(result.reason, 'not-enough-months')
  assert.equal(result.paidMonths, 11)
})

test('Monate mit Pause dazwischen werden zusammengezählt', () => {
  const payments = [...monthly('2025-04-01T10:00:00Z', 6), ...monthly('2026-04-01T10:00:00Z', 6)]
  const result = evaluateLifetimeAccess({ payments })
  assert.equal(result.eligible, true)
  assert.equal(result.paidMonths, 12)
  assert.equal(result.cohort, 'M26')
})

test('optionaler Stichtag schließt spätere Einsteiger aus', () => {
  const result = evaluateLifetimeAccess({
    payments: monthly('2026-07-20T10:00:00Z', 12),
    joinedBefore: new Date('2026-07-11T00:00:00+02:00'),
  })
  assert.equal(result.eligible, false)
  assert.equal(result.reason, 'joined-after-promise')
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
      paidAt: new Date('2025-04-01T10:00:00Z'),
      periodStart: new Date('2025-04-01T10:00:00Z'),
      periodEnd: new Date('2026-04-01T10:00:00Z'),
      amount: 99700,
    },
  ]
  assert.equal(monthsCoveredByPayment(payments[0]), 12)
  const result = evaluateLifetimeAccess({ payments })
  assert.equal(result.eligible, true)
  assert.equal(result.cohort, 'M26')
})

test('PayPal-Zahlungen ohne Periode zählen je einen Monat', () => {
  const payments = Array.from({ length: 12 }, (_, i) => ({
    paidAt: new Date(Date.UTC(2024, 10 + i, 5, 9)),
    amount: 97,
  }))
  const result = evaluateLifetimeAccess({ payments })
  assert.equal(result.eligible, true)
  assert.equal(result.paidMonths, 12)
  assert.equal(result.cohort, 'M25')
  assert.equal(iso(result.contentCutoff), '2026-02-28T23:00:00.000Z')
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
