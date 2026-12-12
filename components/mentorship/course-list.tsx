'use client'

import { useState } from 'react'
import { Progress } from '@/components/ui/progress'
import { matchesLearningStatus, type CourseLearningProgress, type LearningStatus } from '@/lib/mentorship-learning'
import { Check } from './icons'
import { LearningSearch, ProgressFilter } from './learning-search'
import { MentorshipLink } from './navigation-link'

function CourseRow({ course }: { course: CourseLearningProgress }) {
  const { completedLessons, totalLessons, modulesLength, percent } = course
  const completed = totalLessons > 0 && completedLessons === totalLessons
  const lessons = totalLessons === 1 ? 'Lektion' : 'Lektionen'
  const progressLabel = completed ? 'Abgeschlossen' : !totalLessons ? 'Lektionen folgen'
    : completedLessons === null ? `${totalLessons} ${lessons}` : `${completedLessons} von ${totalLessons} ${lessons} abgeschlossen`
  return (
    <MentorshipLink href={`/mentorship/${course.id}`} className="m-content-row" data-completed={completed}>
      <div>
        <h3>{completed ? <Check aria-hidden="true" /> : null}{course.name}</h3>
        <p>{progressLabel} · {modulesLength} {modulesLength === 1 ? 'Modul' : 'Module'}</p>
        {!completed && totalLessons > 0 && percent !== null ? (
          <div className="m-course-progress"><Progress value={percent} aria-label={`Fortschritt im Kurs ${course.name}`} /></div>
        ) : null}
      </div>
      {percent !== null && totalLessons > 0 ? <span className="m-course-percent">{percent} %</span> : null}
    </MentorshipLink>
  )
}

export function MentorshipCourseList({ courses, filterable = false }: { courses: CourseLearningProgress[]; filterable?: boolean }) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<LearningStatus>('all')
  const search = query.trim().toLocaleLowerCase('de')
  const results = filterable ? courses.filter(course =>
    matchesLearningStatus(status, course) && course.name.toLocaleLowerCase('de').includes(search)
  ) : courses

  return <>
    {filterable && courses.length > 1 ? <>
      <div className="m-modules-toolbar">
        <LearningSearch label="Kurse durchsuchen" placeholder="Kurs finden…" value={query} onChange={setQuery} />
        <p aria-live="polite">{search || status !== 'all' ? `${results.length} Treffer` : `${courses.length} Kurse`}</p>
      </div>
      {courses.some(course => course.completedLessons !== null) ? <ProgressFilter value={status} onChange={setStatus} /> : null}
    </> : null}
    {results.map(course => <CourseRow key={course.id} course={course} />)}
    {!results.length ? <div className="m-empty">
      <h2>Keine passenden Kurse</h2>
      <button type="button" className="m-text-link mt-4" onClick={() => { setQuery(''); setStatus('all') }}>Alle Kurse anzeigen</button>
    </div> : null}
  </>
}
