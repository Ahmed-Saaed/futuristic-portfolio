import type { ProjectImage, RawProjectRecord } from '@/types/project';

/**
 * Contentful delivery adapter.
 *
 * Reads `project` entries from the Contentful Delivery API and maps them onto the
 * internal `RawProjectRecord` contract, so the presentation layer never knows
 * whether a project came from Contentful or from src/data/projects.json.
 *
 * The content model owns content only (title, story, stack, media, links).
 * Nothing here decides how a project is displayed.
 */

const CONTENTFUL_CDN = 'cdn.contentful.com';
const REVALIDATE_SECONDS = 300;

interface ContentfulLink {
  sys: { type: 'Link'; linkType: 'Asset' | 'Entry'; id: string };
}

interface ContentfulAsset {
  sys: { id: string };
  fields: {
    title?: string;
    description?: string;
    file?: {
      url?: string;
      contentType?: string;
      details?: { image?: { width?: number; height?: number } };
    };
  };
}

interface ContentfulEntry {
  sys: { id: string };
  fields: Record<string, unknown>;
}

interface ContentfulCollection {
  items: ContentfulEntry[];
  includes?: { Asset?: ContentfulAsset[] };
}

interface ContentfulConfig {
  spaceId: string;
  accessToken: string;
  environment: string;
}

function getConfig(): ContentfulConfig | null {
  const spaceId = process.env.CONTENTFUL_SPACE_ID?.trim();
  const accessToken = process.env.CONTENTFUL_ACCESS_TOKEN?.trim();
  const environment = process.env.CONTENTFUL_ENVIRONMENT?.trim() || 'master';

  if (!spaceId || !accessToken) return null;

  return { spaceId, accessToken, environment };
}

export function isContentfulConfigured(): boolean {
  return getConfig() !== null;
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function asStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => asString(item))
    .filter((item): item is string => Boolean(item));
}

function isLink(value: unknown): value is ContentfulLink {
  return (
    typeof value === 'object' &&
    value !== null &&
    'sys' in value &&
    typeof (value as ContentfulLink).sys?.id === 'string'
  );
}

function resolveAsset(
  value: unknown,
  assets: Map<string, ContentfulAsset>
): ContentfulAsset | null {
  if (isLink(value)) {
    return assets.get(value.sys.id) ?? null;
  }
  return null;
}

function resolveAssets(
  value: unknown,
  assets: Map<string, ContentfulAsset>
): ContentfulAsset[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => resolveAsset(item, assets))
    .filter((asset): asset is ContentfulAsset => asset !== null);
}

function assetUrl(asset: ContentfulAsset | null): string | null {
  const url = asset?.fields?.file?.url;
  if (!url) return null;
  return url.startsWith('//') ? `https:${url}` : url;
}

function assetDescription(asset: ContentfulAsset): string {
  return (
    asString(asset.fields.description) ??
    asString(asset.fields.title) ??
    ''
  );
}

function toProjectImage(asset: ContentfulAsset): ProjectImage | null {
  const url = assetUrl(asset);
  if (!url) return null;

  const image = asset.fields.file?.details?.image;

  return {
    url,
    description: assetDescription(asset),
    width: image?.width ?? 1200,
    height: image?.height ?? 800,
  };
}

function mapEntry(
  entry: ContentfulEntry,
  assets: Map<string, ContentfulAsset>
): RawProjectRecord {
  const fields = entry.fields;
  const cover = resolveAsset(fields.coverImage, assets);
  const coverImage = cover?.fields.file?.details?.image;
  const screenshots = resolveAssets(fields.gallery, assets)
    .map(toProjectImage)
    .filter((image): image is ProjectImage => image !== null);
  const demoAsset = resolveAsset(fields.demoVideo, assets);

  return {
    id: entry.sys.id,
    slug: asString(fields.slug) ?? entry.sys.id,
    title: asString(fields.title) ?? 'Untitled project',
    category: asString(fields.category) ?? 'web',
    categoryLabel: asString(fields.categoryLabel),
    description: asString(fields.summary) ?? '',
    thumbnail: assetUrl(cover) ?? '',
    thumbnailWidth: coverImage?.width,
    thumbnailHeight: coverImage?.height,
    technologies: asStringList(fields.stack),
    liveUrl: asString(fields.liveUrl) ?? null,
    repositoryUrl: asString(fields.repositoryUrl) ?? null,
    status: asString(fields.status) ?? 'published',
    caseStudyDetails: {
      overview: asString(fields.overview) ?? asString(fields.summary) ?? '',
      role: asString(fields.role) ?? '',
      problem: asString(fields.problem) ?? '',
      solution: asString(fields.solution) ?? '',
      architectureDecisions: asStringList(fields.decisions),
      challenges: asStringList(fields.challenges),
      outcome: asString(fields.outcome) ?? '',
      confidentialityNote: asString(fields.confidentialityNote),
    },
    screenshots,
    demoVideoUrl: assetUrl(demoAsset),
  };
}

function orderOf(entry: ContentfulEntry): number {
  const value = entry.fields.order;
  return typeof value === 'number' ? value : Number.MAX_SAFE_INTEGER;
}

/**
 * Returns the project records stored in Contentful, or null when Contentful is
 * not configured or the request fails. A null result tells the caller to fall
 * back to the local records so the site never renders an empty archive.
 */
export async function fetchContentfulProjects(): Promise<
  RawProjectRecord[] | null
> {
  const config = getConfig();
  if (!config) return null;

  const params = new URLSearchParams({
    content_type: 'project',
    include: '2',
    limit: '100',
  });

  const url =
    `https://${CONTENTFUL_CDN}/spaces/${config.spaceId}` +
    `/environments/${config.environment}/entries?${params.toString()}`;

  try {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${config.accessToken}` },
      next: { revalidate: REVALIDATE_SECONDS },
    });

    if (!response.ok) {
      console.error(
        `[contentful] delivery request failed: ${response.status} ${response.statusText}`
      );
      return null;
    }

    const payload = (await response.json()) as ContentfulCollection;
    const assets = new Map<string, ContentfulAsset>(
      (payload.includes?.Asset ?? []).map((asset) => [asset.sys.id, asset])
    );

    return [...payload.items]
      .sort((a, b) => orderOf(a) - orderOf(b))
      .map((entry) => mapEntry(entry, assets));
  } catch (error) {
    console.error('[contentful] delivery request threw', error);
    return null;
  }
}
