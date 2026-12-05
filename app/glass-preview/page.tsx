// Prototyp: Liquid Glass im Mentorship-Bereich (nur lokal und in Vercel-Previews, nie in Production).
// Rendert die Mentorship-Übersicht mit Beispieldaten, damit man die Glas-Bedienelemente ohne Login sieht.
import { notFound } from 'next/navigation'
import { mentorshipSans, mentorshipSerif } from '../mentorship/fonts'
import '../mentorship/mentorship.css'
import '@/components/mentorship-glass/glass-preview.css'
import { GlassMentorshipPreview } from '@/components/mentorship-glass/preview'

export const metadata = { title: 'Liquid Glass Prototyp · Mentorship', robots: { index: false, follow: false } }

type SearchParams = { [key: string]: string | string[] | undefined }

export default async function GlassPreviewPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  if (process.env.VERCEL_ENV === 'production') notFound()
  const params = await searchParams
  const theme = params.theme === 'dark' ? 'dark' : 'light'
  const dialog = params.dialog === '1'
  return (
    <>
      <div hidden data-hide-root-footer="true" />
      <GlassMentorshipPreview className={`m-pat-fonts ${mentorshipSans.variable} ${mentorshipSerif.variable}`}
        initialTheme={theme} openDialog={dialog} />
    </>
  )
}
