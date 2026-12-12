import { ArrowRight, Check, FileText, Play } from '@/components/mentorship/icons'
import type { ReactNode } from 'react'
import { MentorshipLink as Link } from './navigation-link'
import { Progress } from '@/components/ui/progress'
import { formatLearningDuration, learningArtwork } from '@/lib/mentorship-learning'
import type { CourseLearningProgress, LearningTarget, NewLearningContent } from '@/lib/mentorship-learning'
import { MentorshipCourseList } from './course-list'
import { LearningArtwork } from './learning-artwork'
import { MentorshipWelcomeName } from './welcome-name'
import { GlassButton } from '@/components/liquid-glass/glass-button'

type Props = {
  courses: CourseLearningProgress[]
  continueLearning: LearningTarget | null
  newContent: NewLearningContent[]
  onboarding?: ReactNode
  meetup?: ReactNode
}

const labels = {
  'last-opened': 'Zuletzt geöffnet', next: 'Als Nächstes', gap: 'Noch offen',
  'next-module': 'Nächstes Modul', start: 'Dein Start',
}
const dateFormat = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Berlin' })

function LearningCard({ target }: { target: LearningTarget }) {
  const isLesson = target.kind === 'lesson'
  const moduleHref = target.kind !== 'completed' && target.moduleId ? `/mentorship/modul/${target.moduleId}` : null
  const courseHref = `/mentorship/${target.courseId}`
  const href = isLesson ? `${moduleHref}?video=${target.videoId}` : moduleHref ?? courseHref
  const label = isLesson ? labels[target.reason] : target.kind === 'completed' ? 'Kurs abgeschlossen' : 'Weitere Lektionen folgen'
  const title = isLesson ? target.videoTitle : target.kind === 'completed' ? target.courseName : target.moduleName ?? target.courseName
  const lessonInfo = isLesson
    ? [`Lektion ${target.position} von ${target.totalLessons}`, target.isPdf ? 'PDF' : formatLearningDuration(target.duration)].filter(Boolean).join(' · ')
    : null
  const meta = isLesson
    ? [target.courseName, target.moduleName].join(' · ')
    : target.kind === 'waiting' && target.moduleName
      ? target.hasAvailableLessons ? `Alle verfügbaren Lektionen in ${target.courseName} sind abgeschlossen.` : `In ${target.courseName} ist noch kein Lernmaterial verfügbar.`
      : null
  const action = isLesson
    ? target.reason === 'last-opened' ? 'Weiterlernen' : target.reason === 'start' ? 'Erste Lektion starten' : 'Lektion starten'
    : target.kind === 'completed' ? 'Kurs öffnen' : moduleHref ? 'Modulübersicht öffnen' : 'Kurs öffnen'

  return <section className="m-resume" aria-labelledby="resume-heading" data-learning-state={isLesson ? target.reason : target.kind}>
    <div className="m-resume-copy">
      <div className="m-resume-label">
        <span>{target.kind === 'completed' ? <Check aria-hidden="true" /> : isLesson ? target.isPdf ? <FileText aria-hidden="true" /> : <Play aria-hidden="true" /> : null}{label}</span>
        {lessonInfo ? <span>{lessonInfo}</span> : null}
      </div>
      <h2 id="resume-heading">{title}</h2>
      {meta ? <p className="m-resume-meta">{meta}</p> : null}
      {target.totalLessons > 0 ? <div className="m-resume-progress">
        <p>
          <span>{target.completedLessons} von {target.totalLessons} {target.totalLessons === 1 ? 'Lektion' : 'Lektionen'} abgeschlossen</span>
          <strong>{target.percent} %</strong>
        </p>
        {target.kind !== 'completed' ? <Progress value={target.percent} aria-label={`Fortschritt ${target.moduleName ? `im Modul ${target.moduleName}` : `im Kurs ${target.courseName}`}`} /> : null}
      </div> : null}
      <div className="m-resume-actions">
        <GlassButton asChild material="tinted" size="lg" className="m-glass-primary" icon={<ArrowRight aria-hidden="true" />}>
          <Link href={href} prefetch={false}>{action}</Link>
        </GlassButton>
        {isLesson ? <Link className="m-resume-course" href={courseHref} prefetch={false}>Alle Module</Link> : null}
      </div>
    </div>
    <LearningArtwork motif={learningArtwork(target)} />
  </section>
}

export function MentorshipHomeContent({ courses, continueLearning, newContent, onboarding, meetup }: Props) {
  return <div className="m-page">
    <div className="m-page-header"><div>
      <p className="m-eyebrow">Übersicht</p>
      <h1 className="m-page-title">Willkommen{continueLearning && !(continueLearning.kind === 'lesson' && continueLearning.reason === 'start') ? ' zurück' : ''}<MentorshipWelcomeName /></h1>
    </div></div>
    {continueLearning ? <LearningCard target={continueLearning} /> : null}
    {onboarding}
    {meetup}
    {!courses.length ? <p className="m-dashboard-empty">Deine Kurse erscheinen hier, sobald sie verfügbar sind.</p> : <div className="m-home-columns">
      <section aria-labelledby="courses-heading">
        <div className="m-section-heading"><h2 id="courses-heading">Kurse</h2><Link className="m-course-index" href="/mentorship/kurse">Alle Kurse <ArrowRight aria-hidden="true" /></Link></div>
        <MentorshipCourseList courses={courses} />
      </section>
      {newContent.length ? <section aria-labelledby="latest-heading">
        <div className="m-section-heading"><h2 id="latest-heading">Neue Lektionen</h2><span>Hinzugefügt</span></div>
        {newContent.map(item => <Link key={item.videoId} href={`/mentorship/modul/${item.moduleId}?video=${item.videoId}`} prefetch={false} className="m-content-row" data-completed={item.watched}>
          <div>
            <h3>{item.watched ? <Check aria-hidden="true" /> : null}{item.videoTitle}</h3>
            <p>{[item.watched ? 'Abgeschlossen' : null, item.courseName, item.moduleName, item.isPdf ? 'PDF' : null].filter(Boolean).join(' · ')}</p>
          </div>
          <time dateTime={item.addedAt}><span className="sr-only">Hinzugefügt am </span>{dateFormat.format(new Date(item.addedAt))}</time>
        </Link>)}
      </section> : null}
    </div>}
  </div>
}

export function MentorshipCoursesContent({ courses }: { courses: CourseLearningProgress[] }) {
  return <div className="m-page">
    <div className="m-page-header"><div>
      <p className="m-eyebrow">Mentorship</p>
      <h1 className="m-page-title">Alle Kurse</h1>
    </div></div>
    {!courses.length ? <p className="m-dashboard-empty">Deine Kurse erscheinen hier, sobald sie verfügbar sind.</p> : <section aria-label="Kurse" className="m-courses-list">
      <MentorshipCourseList courses={courses} filterable />
    </section>}
  </div>
}
