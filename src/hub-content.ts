import { z } from "zod";

/**
 * Everything a hub page or a course/research page shows, stored as one JSON
 * column per record. All copy is plain text in English and Arabic; the website
 * escapes it. Lists a hub does not use stay empty.
 */
const both = (max: number) => z.strictObject({ en: z.string().trim().min(1, "Write the English text").max(max), ar: z.string().trim().min(1, "Write the Arabic text").max(max) });
const optionalBoth = (max: number) => z.strictObject({ en: z.string().trim().max(max), ar: z.string().trim().max(max) })
  .refine(value => Boolean(value.en) === Boolean(value.ar), "Fill in both languages, or leave both empty");

/** A path on the website ("/assets/hubs/1.webp") or a full HTTP(S) address. */
export function isSiteLink(value: string) {
  if (/^\/(?![/\\])/.test(value)) return !/[\s\\]/.test(value);
  try { return ["http:", "https:"].includes(new URL(value).protocol); } catch { return false; }
}
const link = z.string().trim().max(2048).refine(isSiteLink, "Enter a website path that starts with / or an HTTP(S) URL");
const optionalLink = z.union([z.literal(""), link]);
const short = (max: number) => z.string().trim().max(max);

export const hubIcons = ["book", "briefcase", "calendar", "report", "graduation", "handshake", "messages", "mic", "news", "shield", "sparkles", "star", "users"] as const;
export const articleTopicIds = ["influencer-industry", "ai-future", "cybersecurity", "marketing-economy", "ethics-regulations", "social-impact", "research-publications"] as const;

/**
 * The cards of each hub: every kind belongs to one hub, and each record is a card
 * with an image plus its own page at /{hub}/{kind}/{slug}/.
 */
export const hubCardKinds = ["courses", "research", "consultations", "reports", "stories", "events"] as const;

// `consultations`, `stories` and `reports` became records in `hub_programs`
// (migration 20261230100000). The lists stay valid here only so older pages and
// records keep working; the website and the dashboard no longer show them.
export const hubContentSchema = z.strictObject({
  tagline: both(500),
  description: both(5000),
  image: link,
  alt: both(300),
  headline: optionalBoth(250),
  intro: optionalBoth(1000),
  form: z.strictObject({ button: both(80), title: both(150), intro: both(1000) }),
  seo: z.strictObject({ title: both(150), description: both(400) }),
  texts: z.record(z.string().regex(/^[A-Za-z]{1,40}$/), both(2000)).refine(value => Object.keys(value).length <= 60, "Too many texts"),
  services: z.array(z.strictObject({ number: short(4), title: both(250), text: both(3000) })).max(20),
  links: z.array(z.strictObject({ icon: z.enum(hubIcons), href: link, title: both(150), text: both(500) })).max(12),
  consultations: z.array(z.strictObject({ id: short(80).regex(/^[a-z0-9-]*$/, "Use lowercase letters, numbers and hyphens"), title: both(150), scope: both(2000), audience: both(2000), deliverables: z.array(both(500)).max(20), format: both(500) })).max(20),
  steps: z.array(both(500)).max(12),
  criteria: z.array(z.strictObject({ title: both(150), text: both(1000) })).max(20),
  benefits: z.array(z.strictObject({ title: both(150), text: both(1000) })).max(20),
  stories: z.array(z.strictObject({ name: both(150), image: optionalLink, story: both(3000), link: optionalLink })).max(50),
  reports: z.array(z.strictObject({ title: both(250), text: both(1000), image: link, date: z.union([z.literal(""), z.iso.date()]), topic: z.enum(articleTopicIds), href: link })).max(50),
});

export const programContentSchema = z.strictObject({
  badge: optionalBoth(150),
  date: optionalBoth(100),
  seoTitle: both(150),
  summary: both(1000),
  facts: z.array(z.strictObject({ label: both(150), value: both(1000) })).max(20),
  overview: z.array(both(5000)).max(20),
  outlineTitle: both(150),
  outline: z.array(z.strictObject({ title: both(300), text: both(2000) })).max(40),
  pointsTitle: both(150),
  points: z.array(both(2000)).max(40),
  images: z.array(z.strictObject({ src: link, alt: both(300), width: z.number().int().positive().max(20000).nullable(), height: z.number().int().positive().max(20000).nullable(), focus: z.string().trim().regex(/^(\d{1,3}% \d{1,3}%)?$/, "Use two percentages, for example 50% 30%") })).min(1, "Add at least one photo").max(40),
  coverage: z.array(z.strictObject({ title: both(500), source: both(300), href: optionalLink, newsId: z.number().int().positive().max(2147483647).nullable() })).max(40),
  /** Publisher's page of a study; null for courses and unpublished research. */
  paper: z.strictObject({ href: link, doi: short(200), journal: short(300), published: z.iso.date(), volume: short(40), issue: short(40), pages: short(40), issn: short(40) }).nullable(),
  /** Opens this page instead of a details page, for a report the website already has. */
  link: optionalLink.optional(),
  /** Category and publication date in the Knowledge Hub archive; used by reports. */
  topic: z.enum(articleTopicIds).optional(),
  publishedOn: z.union([z.literal(""), z.iso.date()]).optional(),
});
