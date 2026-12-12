'use client'

import { useRef } from 'react'
import { MagnifyingGlass, X } from './icons'
import type { LearningStatus } from '@/lib/mentorship-learning'

type Props = {
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
}

export function LearningSearch({ label, placeholder, value, onChange }: Props) {
  const field = useRef<HTMLInputElement>(null)
  return (
    <div className="m-search">
      <MagnifyingGlass aria-hidden="true" />
      <input
        ref={field}
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={event => onChange(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Escape' && value) {
            event.preventDefault()
            onChange('')
          }
        }}
      />
      {value ? <button type="button" aria-label="Suche löschen" onClick={() => {
        onChange('')
        field.current?.focus()
      }}><X aria-hidden="true" /></button> : null}
    </div>
  )
}

const filters: Array<{ value: LearningStatus; label: string }> = [
  { value: 'all', label: 'Alle' },
  { value: 'open', label: 'Nicht begonnen' },
  { value: 'started', label: 'In Arbeit' },
  { value: 'done', label: 'Fertig' },
]

export function ProgressFilter({ value, onChange }: { value: LearningStatus; onChange: (status: LearningStatus) => void }) {
  return <div className="m-status-filter" role="group" aria-label="Nach Fortschritt filtern">
    {filters.map(filter => (
      <button key={filter.value} type="button" aria-pressed={value === filter.value} onClick={() => onChange(filter.value)}>
        {filter.label}
      </button>
    ))}
  </div>
}
