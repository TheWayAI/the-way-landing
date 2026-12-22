import type { MetadataRoute } from "next"
import { publications } from "@/lib/research"

const SITE = "https://followtheway.io"

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date()
  return [
    { url: SITE, lastModified: now, changeFrequency: "monthly", priority: 1 },
    { url: `${SITE}/vision`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE}/research`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    ...publications
      .filter(p => p.status !== "draft")
      .map(p => ({
        url: `${SITE}/research/${p.slug}`,
        lastModified: now,
        changeFrequency: "yearly" as const,
        priority: 0.6,
      })),
  ]
}
