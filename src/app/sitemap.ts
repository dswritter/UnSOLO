import type { MetadataRoute } from 'next'
import { createClient } from '@supabase/supabase-js'

const baseUrl = 'https://unsolo.in'

// Hourly refresh — new trips/listings don't need to appear in the sitemap instantly.
export const revalidate = 3600

function svc() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

async function getPackageEntries(): Promise<MetadataRoute.Sitemap> {
  const supabase = svc()
  const { data, error } = await supabase
    .from('packages')
    .select('slug, updated_at')
    .eq('is_active', true)
    .or('moderation_status.is.null,moderation_status.eq.approved')
  if (error) console.error('[sitemap] packages query error:', error)

  return (data || []).map((row) => ({
    url: `${baseUrl}/packages/${row.slug}`,
    lastModified: row.updated_at ? new Date(row.updated_at) : undefined,
    changeFrequency: 'weekly' as const,
    priority: 0.6,
  }))
}

async function getServiceListingEntries(): Promise<MetadataRoute.Sitemap> {
  const supabase = svc()
  const { data, error } = await supabase
    .from('service_listings')
    .select('slug, type, updated_at')
    .eq('is_active', true)
    .in('type', ['stays', 'activities', 'rentals'])
    .or('status.eq.approved,and(status.eq.pending,first_approved_at.not.is.null)')
  if (error) console.error('[sitemap] service_listings query error:', error)

  return (data || []).map((row) => ({
    url: `${baseUrl}/listings/${row.type}/${row.slug}`,
    lastModified: row.updated_at ? new Date(row.updated_at) : undefined,
    changeFrequency: 'weekly' as const,
    priority: 0.6,
  }))
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date()

  const staticEntries: MetadataRoute.Sitemap = [
    { url: baseUrl, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${baseUrl}/leaderboard`, lastModified: now, changeFrequency: 'daily', priority: 0.8 },
    { url: `${baseUrl}/host`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${baseUrl}/contact`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${baseUrl}/terms`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${baseUrl}/privacy`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${baseUrl}/refund-policy`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
  ]

  const [packageEntries, serviceListingEntries] = await Promise.all([
    getPackageEntries(),
    getServiceListingEntries(),
  ])

  return [...staticEntries, ...packageEntries, ...serviceListingEntries]
}
