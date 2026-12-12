import 'server-only'
import { isTransientDbConnectionError, prisma, withPrismaRetry } from '@/lib/prisma'
import { videoCutoffWhere } from '@/lib/mentorship-access'
import type { SidebarKurs } from '@/lib/sidebar-data'
import { hasLearningMaterial, learningPercent, selectLearningTarget } from '@/lib/mentorship-learning'
import type { CourseLearningProgress, LearningTarget, NewLearningContent } from '@/lib/mentorship-learning'

function courseScope(courseIds: string[], cutoff: Date | null) {
  const limit = videoCutoffWhere(cutoff)
  const moduleFilter = { playlistId: { in: courseIds }, ...limit }
  const chapter = { module: moduleFilter, ...limit }
  return { chapter, video: { chapter, ...limit } }
}

async function getLastOpenedVideo(userId: string, scope: ReturnType<typeof courseScope>) {
  try {
    const state = await withPrismaRetry(() => prisma.userPlaybackState.findUnique({
      where: { userId, lastVideo: { is: scope.video } },
      select: { lastVideo: { select: { id: true, chapter: { select: { module: { select: { playlistId: true } } } } } } },
    }), { label: 'Load playback state' })
    return state?.lastVideo ?? null
  } catch (error) {
    if (isTransientDbConnectionError(error)) throw error
    // Retain the existing fallback while older installations lack playback-state storage.
    return null
  }
}

async function getLearningCourse(id: string, cutoff: Date | null) {
  const limit = videoCutoffWhere(cutoff)
  return withPrismaRetry(() => prisma.playlist.findUnique({
    where: { id },
    select: {
      id: true, name: true,
      modules: { where: limit, select: {
        id: true, name: true, order: true, createdAt: true,
        chapters: { where: limit, select: {
          id: true, order: true, createdAt: true,
          videos: { where: limit, select: {
            id: true, title: true, order: true, createdAt: true,
            bunnyGuid: true, pdfUrl: true, duration: true,
          } },
        } },
      } },
    },
  }), { label: 'Load learning course' })
}

async function loadCourseProgress(
  userId: string | null,
  courses: SidebarKurs[],
  savedOrder: string[] | null,
  contentCutoff: Date | null,
  includeLastWatched: boolean,
) {
  const scope = courseScope(courses.map(course => course.id), contentCutoff)
  const [chapters, watched, moduleCounts] = await withPrismaRetry(() => Promise.all([
    prisma.chapter.findMany({
      where: scope.chapter,
      select: {
        module: { select: { playlistId: true } },
        _count: { select: { videos: contentCutoff ? { where: videoCutoffWhere(contentCutoff) } : true } },
      },
    }),
    userId ? prisma.videoProgress.findMany({
      where: { userId, watched: true, video: scope.video },
      orderBy: includeLastWatched ? [{ watchedAt: { sort: 'desc', nulls: 'last' } }, { updatedAt: 'desc' }] : undefined,
      select: { videoId: true, video: { select: { chapter: { select: { module: { select: { playlistId: true } } } } } } },
    }) : Promise.resolve([]),
    // Die gemeinsame Sidebar kennt die Gesamtzahl, aber keinen persönlichen Stichtag.
    contentCutoff ? prisma.module.groupBy({
      by: ['playlistId'], where: scope.chapter.module, _count: { _all: true },
    }) : Promise.resolve([]),
  ]), { label: 'Load course progress' })

  const visibleModuleCounts = new Map(moduleCounts.map(row => [row.playlistId, row._count._all]))
  const totalByCourse = new Map<string, number>()
  for (const chapter of chapters) {
    const courseId = chapter.module.playlistId
    totalByCourse.set(courseId, (totalByCourse.get(courseId) ?? 0) + chapter._count.videos)
  }
  const completedByCourse = new Map<string, number>()
  for (const row of watched) {
    const courseId = row.video.chapter.module.playlistId
    completedByCourse.set(courseId, (completedByCourse.get(courseId) ?? 0) + 1)
  }
  const order = new Map((savedOrder ?? []).map((id, index) => [id, index]))
  const compareSavedOrder = (a: SidebarKurs, b: SidebarKurs) =>
    (order.get(a.id) ?? order.size) - (order.get(b.id) ?? order.size)
  const orderedCourses = [...courses].sort(compareSavedOrder)
  const courseProgress = orderedCourses.map(course => {
    const totalLessons = totalByCourse.get(course.id) ?? 0
    const completedLessons = userId ? completedByCourse.get(course.id) ?? 0 : null
    return {
      id: course.id, name: course.name, modulesLength: contentCutoff ? visibleModuleCounts.get(course.id) ?? 0 : course.modulesLength,
      totalLessons, completedLessons,
      percent: completedLessons === null ? null : learningPercent(completedLessons, totalLessons),
    }
  })

  return { courseProgress, watched, compareSavedOrder }
}

/** Die Kursliste braucht weder die letzte Position noch Empfehlungen oder neue Lektionen. */
export async function getMentorshipCourseProgress(
  userId: string | null,
  courses: SidebarKurs[],
  savedOrder: string[] | null,
  contentCutoff: Date | null = null,
): Promise<CourseLearningProgress[]> {
  if (!courses.length) return []
  const { courseProgress } = await loadCourseProgress(userId, courses, savedOrder, contentCutoff, false)
  return courseProgress
}

export async function getMentorshipDashboardData(
  userId: string | null,
  courses: SidebarKurs[],
  savedOrder: string[] | null,
  // Dauerhafter Zugang nach 12 Monaten: nur Inhalte bis zum Cutoff (lib/mentorship-lifetime-rule.mjs).
  contentCutoff: Date | null = null,
): Promise<{ courses: CourseLearningProgress[]; continueLearning: LearningTarget | null; newContent: NewLearningContent[] }> {
  if (!courses.length) return { courses: [], continueLearning: null, newContent: [] }

  const courseIds = courses.map(course => course.id)
  const scope = courseScope(courseIds, contentCutoff)
  const [{ courseProgress, watched, compareSavedOrder }, lastOpened, recent] = await Promise.all([
    loadCourseProgress(userId, courses, savedOrder, contentCutoff, true),
    userId ? getLastOpenedVideo(userId, scope) : Promise.resolve(null),
    withPrismaRetry(() => prisma.video.findMany({
      where: {
        ...scope.video,
        OR: [
          { AND: [{ bunnyGuid: { not: null } }, { bunnyGuid: { not: '' } }] },
          { AND: [{ pdfUrl: { not: null } }, { pdfUrl: { not: '' } }] },
        ],
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], take: 4,
      select: {
        id: true, title: true, createdAt: true, bunnyGuid: true, pdfUrl: true,
        chapter: { select: { module: { select: { id: true, name: true, playlist: { select: { name: true } } } } } },
      },
    }), { label: 'Load recent lessons' }),
  ])

  const watchedIds = new Set(watched.map(row => row.videoId))
  const lastVideo = lastOpened ?? (watched[0] ? { id: watched[0].videoId, chapter: watched[0].video.chapter } : null)
  let continueLearning: LearningTarget | null = null
  const focusCourseId = lastVideo?.chapter.module.playlistId
  if (userId && focusCourseId && courseIds.includes(focusCourseId)) {
    const course = await getLearningCourse(focusCourseId, contentCutoff)
    if (course) continueLearning = selectLearningTarget(course, watchedIds, lastVideo.id)
  }
  if (userId && !continueLearning) {
    // Sidebar input is newest-first. Without a saved order the learning start is the oldest course.
    const startCourses = [...courses].reverse().sort(compareSavedOrder)
    for (const item of startCourses) {
      const course = await getLearningCourse(item.id, contentCutoff)
      if (!course) continue
      const target = selectLearningTarget(course, watchedIds)
      continueLearning ??= target
      if (target.kind === 'lesson') { continueLearning = target; break }
    }
  }

  const resumeId = continueLearning?.kind === 'lesson' ? continueLearning.videoId : null
  const newContent = recent.filter(video => video.id !== resumeId && hasLearningMaterial(video)).slice(0, 3).map(video => ({
    videoId: video.id, videoTitle: video.title, moduleId: video.chapter.module.id,
    moduleName: video.chapter.module.name, courseName: video.chapter.module.playlist.name,
    addedAt: video.createdAt.toISOString(), watched: watchedIds.has(video.id),
    isPdf: !video.bunnyGuid?.trim() && Boolean(video.pdfUrl?.trim()),
  }))
  return { courses: courseProgress, continueLearning, newContent }
}
