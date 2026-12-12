'use client'

import { useId, useState } from 'react'

// Y-Koordinaten der Kerzen aus der öffentlichen Folie 16 (M2, 21.01.2022).
// Gleicher Maßstab in allen Schritten. Keine geschätzten Kurse, Signale oder Live-Daten.
const candles = [
  { time: '10:18', high: 349, top: 361, bottom: 391, low: 401, up: false },
  { time: '10:20', high: 379, top: 389, bottom: 442, low: 442, up: false },
  { time: '10:22', high: 421, top: 431, bottom: 442, low: 452, up: true },
  { time: '10:24', high: 361, top: 373, bottom: 432, low: 433, up: true },
  { time: '10:26', high: 294, top: 312, bottom: 373, low: 379, up: true },
  { time: '10:28', high: 301, top: 312, bottom: 331, low: 342, up: false },
  { time: '10:30', high: 243, top: 248, bottom: 331, low: 351, up: true },
]

const steps = [
  {
    title: 'Der Impuls',
    text: 'Die Kerze um 10:26 Uhr schließt über 14.600. Der Punkt markiert das Hoch der Kerze davor. Bleibt die nächste Kerze darüber?',
    marker: 3,
  },
  {
    title: 'Die Bestätigung',
    text: 'Um 10:30 Uhr schließt die dritte Kerze. Ihr Tief liegt über dem Hoch der ersten um 10:24 Uhr. Die Lücke zwischen den beiden Dochten ist die bullische Fair Value Gap.',
    marker: 5,
  },
  {
    title: 'Der Rücklauf',
    text: 'Die Kerze von 10:30 bis 10:32 Uhr erreicht 14.614,00. Ihr Docht reicht in die schraffierte Fläche. Zu diesem Zeitpunkt ist die Lücke schon bestätigt.',
    marker: 6,
  },
]

const x = (index: number) => 30 + 58 * index

function LessonChart({ step }: { step: number }) {
  const hatchId = useId()
  const firstHigh = candles[3].high
  const thirdLow = candles[5].low
  const gap = { x: x(3), y: thirdLow, width: 395 - x(3), height: firstHigh - thirdLow }
  const marker = steps[step].marker
  return (
    <svg viewBox="0 216 484 282" className="example-chart" aria-hidden="true">
      <path d="M12 268H472M12 317H472M12 415H472M12 464H472" stroke="var(--line)" />
      <path d="M12 366H395" stroke="var(--text-3)" />
      <text x="472" y="372" textAnchor="end">14.600</text>
      {step === 0 ? <path d={`M${x(3)} ${firstHigh}H395`} stroke="var(--wick)" strokeDasharray="5 5" strokeWidth="2" /> : <>
        <defs>
          <pattern id={hatchId} width="6" height="6" patternUnits="userSpaceOnUse">
            <path d="M0 6L6 0" stroke="var(--zone)" opacity=".65" />
          </pattern>
        </defs>
        <rect {...gap} fill="var(--zone)" opacity=".08" />
        <rect {...gap} fill={`url(#${hatchId})`} />
        <path d={`M${x(3)} ${thirdLow}H395M${x(3)} ${firstHigh}H395`} stroke="var(--zone)" />
      </>}
      {candles.slice(0, 5 + step).map((candle, index) => (
        <g key={candle.time} transform={`translate(${x(index)} 0)`} opacity={index < 3 ? 0.4 : 1}>
          <path d={`M0 ${candle.high} V${candle.low}`} stroke="var(--wick)" strokeWidth="1.7" />
          <rect x="-18" y={candle.top} width="36" height={candle.bottom - candle.top} rx="1"
            fill={candle.up ? 'var(--up)' : 'var(--down)'} stroke="var(--wick)" strokeWidth="1.2" />
          {index >= 3 ? <text y="489" textAnchor="middle">{candle.time}</text> : null}
        </g>
      ))}
      {step > 0 ? <circle cx={x(3)} cy={firstHigh} r="4" fill="var(--zone)" /> : null}
      {step === 2 ? <circle cx={x(5)} cy={thirdLow} r="4" fill="var(--zone)" /> : null}
      <circle cx={x(marker)} cy={step === 0 ? firstHigh : candles[marker].low} r="6" fill="var(--wick)" stroke="var(--surface)" strokeWidth="2" />
    </svg>
  )
}

export function LessonExample({ onSlide }: { onSlide: () => void }) {
  const [step, setStep] = useState(0)
  const last = step === steps.length - 1
  return (
    <div className="example">
      <div className="example-context"><strong>NQ · 2 Minuten</strong><span>21.01.2022 · New York</span></div>
      <LessonChart step={step} />
      <div className="example-explanation" aria-live="polite" aria-atomic="true">
        <div><span>Schritt {step + 1} von {steps.length}</span></div>
        <h3>{steps[step].title}</h3>
        <p>{steps[step].text}</p>
      </div>
      <div className="example-actions">
        <button type="button" aria-label="Vorheriger Schritt" disabled={!step} onClick={() => setStep(step - 1)}>←</button>
        <button type="button" className="example-next" onClick={() => setStep(last ? 0 : step + 1)}>
          {last ? 'Noch einmal' : <span>Nächste Kerze<span className="example-arrow" aria-hidden="true"> →</span></span>}
        </button>
        <button type="button" className="example-source" onClick={onSlide}>Originalfolie</button>
      </div>
    </div>
  )
}
