export const SEEHEIM_MEETUP_PATH = '/mentorship/events/seeheim'
export const SEEHEIM_MEETUP_DATE = '2027-02-27'
export const SEEHEIM_MEETUP_TITLE = 'PAT Community-Meetup Seeheim'

/**
 * This draft is never shown in production, even to admins. An operator may
 * explicitly enable it for a local development server, but not a custom deploy.
 * @param {{userId?: string | null, isAdmin: boolean, vercelEnv?: string, nodeEnv?: string, localPreview?: string}} options
 */
export function canPreviewSeeheimMeetup({ userId, isAdmin, vercelEnv, nodeEnv, localPreview }) {
  if (!userId || !isAdmin) return false
  return vercelEnv === 'preview' ||
    (!vercelEnv && nodeEnv === 'development' && localPreview === '1')
}
