# Portfolio content in Contentful

The project archive is content, not code. Every card and case study on the site is
one entry of the `project` content type in Contentful. The site reads those entries
at build time and revalidates every 5 minutes, so publishing in Contentful updates
the site without a deploy.

The content model is deliberately content-only. A gallery, a horizontal scroll or a
completely different project page can be built later without touching a single entry,
because nothing in the model describes layout.

## The `project` content type

| Field | Type | Notes |
| --- | --- | --- |
| Title | Short text | Required. Shown as the card heading. |
| Slug | Short text | Required, unique, `kebab-case`. Becomes `/work/<slug>`. |
| Summary | Long text | Required, max 400 characters. The card subtitle. |
| Category | Short text | `web` or `react-native`. Drives the archive filters. |
| Category Label | Short text | Optional human label, e.g. "Mobile Application". |
| Status | Short text | `published` or `placeholder`. `placeholder` marks an unfinished entry. |
| Stack | List of short text | One technology per item. |
| Role | Short text | What he owned on the project. |
| Overview | Long text | One paragraph: what the product is. |
| Problem | Long text | Required. What was broken or missing. |
| Solution | Long text | Required. How it was engineered. |
| Key Decisions | List of short text | The architecture and technique calls worth defending in an interview. |
| Challenges | List of short text | What was hard, honestly. |
| Outcome | Long text | What was verified. No invented metrics. |
| Confidentiality Note | Short text | Optional. Shown when the source or data cannot be public. |
| Cover Image | Media | One asset. |
| Gallery | Media, many | Product screens. Order is the order they appear. |
| Demo Video | Media | One asset, mp4. Rendered as a player on the case study. |
| Live URL | Short text | Optional. |
| Repository URL | Short text | Optional. Leave empty for a private repo. |
| Order | Integer | Sort order in the archive. Lower first. |
| Featured | Boolean | Reserved for a future homepage selection. |

## Adding a project

1. Contentful → Content → Add entry → Project. Fill the fields, upload the screens
   and the demo video, publish.
2. Nothing else. The archive and the case study page appear within 5 minutes, or on
   the next deploy.

## How the site consumes it

```
Contentful Delivery API
        │
        ▼
src/lib/projects/contentful.ts      maps entries + assets to RawProjectRecord
        │
        ▼
src/lib/projects/project-adapter.ts  normalises to the ProjectItem domain model
        │
        ▼
components                          ProjectGallery, ProjectCard, ProjectCaseStudy
```

`src/lib/projects/project-service.ts` exposes `loadProjects()` and
`loadProjectBySlug()`. Both fall back to `src/data/projects.json` when the
Contentful environment variables are missing or the request fails, so the site never
renders an empty archive and local development works without credentials.

Server components call those loaders (`src/app/page.tsx`, `src/app/work/page.tsx`,
`src/app/work/[slug]/page.tsx`) and pass the result into the client components, which
keep their own filter, pagination and animation state.

## Environment variables

| Variable | Where |
| --- | --- |
| `CONTENTFUL_SPACE_ID` | Vercel project settings (and `.env.local` locally) |
| `CONTENTFUL_ACCESS_TOKEN` | Content Delivery API token, same places |
| `CONTENTFUL_ENVIRONMENT` | Optional, defaults to `master` |

Only the delivery token is needed by the site. The management token used by the
provisioning script never belongs in this repository or in Vercel.

## Provisioning from scratch

`scripts/contentful-provision.mjs` creates the content type, uploads the media,
publishes an entry and prints the delivery token. It is idempotent: run it again and
it updates instead of duplicating.

```bash
CONTENTFUL_MANAGEMENT_TOKEN=CFPAT-... \
  node scripts/contentful-provision.mjs \
  --space <spaceId> \
  --entry scripts/data/marketos.json \
  --media-dir /path/to/media
```

The entry JSON holds the copy and the media file names; see
`scripts/data/marketos.json`.
