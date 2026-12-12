// app/mentorship/[id]/page.tsx

import { prisma } from '@/lib/prisma'
import { notFound } from 'next/navigation'
import { Sidebar } from '@/components/Sidebar'
import { ModulDetailClient } from '@/components/modul-detail-client'
import { ModuleGridClient } from '@/components/module-grid-client'
import { getIsAdmin } from '@/lib/authz'
import { auth } from '@clerk/nextjs/server'
import { getSidebarData } from '@/lib/sidebar-data'
import { getMentorshipAccessState, videoCutoffWhere } from '@/lib/mentorship-access'
import { hasLearningMaterial, learningPercent } from '@/lib/mentorship-learning'

export const metadata = { title: 'Kursinhalte' }

interface Props {
  params: Promise<{ id: string }>
}



export default async function DynamicCoursePage({ params }: Props) {
  const { id } = await params
  const authPromise = auth()
  const sidebarDataPromise = getSidebarData()
  const kursPromise = prisma.playlist.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      description: true,
    },
  })
  const { userId, sessionClaims } = await authPromise
  const isAdminPromise = userId ? getIsAdmin(userId, sessionClaims) : Promise.resolve(false)
  const accessPromise = userId ? getMentorshipAccessState(userId, sessionClaims) : Promise.resolve(null)
  const [isAdmin, { kurseForSidebar, pagesForSidebar, savedSidebarOrder }, kurs, access] =
    await Promise.all([isAdminPromise, sidebarDataPromise, kursPromise, accessPromise])
  // Dauerhafter Zugang nach 12 Monaten: nur Inhalte bis zum Cutoff (lib/mentorship-lifetime-rule.mjs).
  const cutoffWhere = videoCutoffWhere(access?.contentCutoff ?? null)

  if (kurs) {
    // Es ist ein Kurs → Module-Grid
    // Schlank: Module + Kapitel-Count und Video-Dauer Summen (ohne alle Kapitel/Videos zu laden)
    const [modules, chapters, videoStatsByChapter, watchedProgressRows] =
      await Promise.all([
        prisma.module.findMany({
          where: { playlistId: kurs.id, ...cutoffWhere },
          orderBy: [{ order: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            name: true,
            description: true,
            imageUrl: true,
            _count: { select: { chapters: { where: cutoffWhere } } },
          },
        }),
        prisma.chapter.findMany({
          where: { module: { playlistId: kurs.id, ...cutoffWhere }, ...cutoffWhere },
          select: { id: true, moduleId: true },
        }),
        prisma.video.groupBy({
          by: ['chapterId'],
          where: {
            chapter: { module: { playlistId: kurs.id, ...cutoffWhere }, ...cutoffWhere },
            ...cutoffWhere,
          },
          _count: { _all: true },
          _sum: { duration: true },
        }),
        // Für Progress: nur "watched" Rows laden (deutlich weniger als alle Video-IDs)
        !isAdmin && userId
          ? prisma.videoProgress.findMany({
              where: {
                userId,
                watched: true,
                video: { chapter: { module: { playlistId: kurs.id, ...cutoffWhere }, ...cutoffWhere }, ...cutoffWhere },
              },
              select: {
                video: { select: { chapter: { select: { moduleId: true } } } },
              },
            })
          : Promise.resolve([]),
      ])

    const moduleIdByChapterId = new Map(chapters.map((c) => [c.id, c.moduleId]))
    const durationByModuleId: Record<string, number> = {}

    for (const m of modules) durationByModuleId[m.id] = 0

    for (const row of videoStatsByChapter) {
      const moduleId = moduleIdByChapterId.get(row.chapterId)
      if (!moduleId) continue
      const seconds = row._sum.duration ?? 0
      durationByModuleId[moduleId] = (durationByModuleId[moduleId] ?? 0) + seconds
    }

    // Progress Map: { [moduleId]: { totalLessons, completedLessons, percent } }
    const totalLessonsByModuleId: Record<string, number> = {}
    const completedLessonsByModuleId: Record<string, number> = {}

    for (const m of modules) {
      totalLessonsByModuleId[m.id] = 0
      completedLessonsByModuleId[m.id] = 0
    }

    for (const row of videoStatsByChapter) {
      const moduleId = moduleIdByChapterId.get(row.chapterId)
      if (!moduleId) continue
      totalLessonsByModuleId[moduleId] =
        (totalLessonsByModuleId[moduleId] ?? 0) + (row._count._all ?? 0)
    }

    for (const row of watchedProgressRows as Array<{ video: { chapter: { moduleId: string } } }>) {
      const moduleId = row.video.chapter.moduleId
      completedLessonsByModuleId[moduleId] = (completedLessonsByModuleId[moduleId] ?? 0) + 1
    }

    const progressByModuleId: Record<
      string,
      { totalLessons: number; completedLessons: number; percent: number }
    > = {}

    if (!isAdmin && userId) {
      for (const m of modules) {
        const totalLessons = totalLessonsByModuleId[m.id] ?? 0
        const completedLessons = completedLessonsByModuleId[m.id] ?? 0
        progressByModuleId[m.id] = {
          totalLessons,
          completedLessons,
          percent: learningPercent(completedLessons, totalLessons),
        }
      }
    }

    const modulesForGrid = modules.map((m) => {
      const chapterCount = m._count.chapters
      const totalSeconds = durationByModuleId[m.id] ?? 0
      return {
        id: m.id,
        name: m.name,
        description: m.description ?? null,
        imageUrl: m.imageUrl ?? null,
        // Performance: Client braucht nur die Anzahl, kein Dummy-Array (spart JSON/JS).
        chaptersCount: chapterCount,
        totalDurationSeconds: totalSeconds > 0 ? totalSeconds : null,
      }
    })

    return (
      <div className="m-workspace">
        <div className="m-desktop-sidebar hidden xl:block">
          <Sidebar
            kurse={kurseForSidebar}
            pages={pagesForSidebar}
            savedSidebarOrder={savedSidebarOrder}
            activeCourseId={kurs.id}
            isAdmin={isAdmin}
          />
        </div>

        <div className="m-page-scroll">

        <div className="flex flex-wrap gap-6 sm:gap-8 items-start">  {/* Neuer Flex-Wrapper: Module links breit, + rechts kompakt */}
            {/* 1. Alle Module: volle Breite */}
            <ModuleGridClient 
              modules={modulesForGrid}
              playlistId={kurs.id}
              playlistName={kurs.name}
              playlistDescription={kurs.description}
              isAdmin={isAdmin}
              initialProgressByModuleId={!isAdmin && userId ? progressByModuleId : undefined}
            />
            
          </div>
        </div>
      </div>
    )
  }

  // Wenn nicht Kurs → prüfe, ob es ein Modul ist
  const modulPromise = prisma.module.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      playlist: {
        select: {
          id: true,
          name: true,
        },
      },
      chapters: {
        orderBy: [{ order: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
        where: cutoffWhere,
        select: {
          id: true,
          name: true,
          order: true,
          videos: {
            where: cutoffWhere,
            orderBy: [{ order: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
            select: {
              id: true,
              title: true,
              bunnyGuid: true,
              thumbnailUrl: true,
              showNotes: true,
              pdfUrl: true,
              duration: true,
              order: true,
              updatedAt: true,
            },
          },
        },
      },
    },
  })
  const watchedProgressRowsPromise =
    !isAdmin && userId
      ? prisma.videoProgress.findMany({
          where: {
            userId,
            watched: true,
            video: { chapter: { moduleId: id, ...cutoffWhere }, ...cutoffWhere },
          },
          select: { videoId: true },
        })
      : Promise.resolve([])
  const [modul, watchedProgressRows] = await Promise.all([
    modulPromise,
    watchedProgressRowsPromise,
  ])

  if (!modul) notFound()
  if (access?.contentCutoff && modul.chapters.every((chapter) => chapter.videos.length === 0)) notFound()

  const allVideos = modul.chapters.flatMap((ch) => ch.videos)
  const initialVideoId =
    allVideos.find(hasLearningMaterial)?.id ?? allVideos[0]?.id ?? null

  // Performance: Fortschritt direkt serverseitig und parallel laden → kein extra Client-Fetch nötig.
  const initialWatchedVideoIds = watchedProgressRows.map((r) => r.videoId)

  return (
    <div className="m-workspace">
      <div className="m-desktop-sidebar hidden xl:block">
        <Sidebar
          kurse={kurseForSidebar}
          pages={pagesForSidebar}
          savedSidebarOrder={savedSidebarOrder}
          activeCourseId={modul.playlist?.id ?? null}
          isAdmin={isAdmin}
        />
      </div>
      <ModulDetailClient
        key={modul.id}
        modul={modul}
        initialVideoId={initialVideoId}
        initialWatchedVideoIds={initialWatchedVideoIds}
        isAdmin={isAdmin}
      />
    </div>
  )
}
