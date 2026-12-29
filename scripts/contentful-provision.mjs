#!/usr/bin/env node
/**
 * Provisions the portfolio Contentful space from the command line.
 *
 *   1. creates (or updates) the `project` content type
 *   2. uploads and publishes the media files an entry references
 *   3. creates (or updates) and publishes the entry itself
 *   4. prints the Content Delivery API token for the site's environment
 *
 * Usage:
 *   CONTENTFUL_MANAGEMENT_TOKEN=CFPAT-... node scripts/contentful-provision.mjs \
 *     --space <spaceId> \
 *     --entry scripts/data/marketos.json \
 *     --media-dir /path/to/media
 *
 * The entry JSON holds the copy; the media files are referenced by file name
 * inside it. Nothing here is presentation: the site decides how a project looks.
 */

import { readFile } from 'node:fs/promises';
import path from 'node:path';

const API = 'https://api.contentful.com';
const UPLOAD_API = 'https://upload.contentful.com';
const LOCALE = 'en-US';

const token = process.env.CONTENTFUL_MANAGEMENT_TOKEN;
if (!token) {
  console.error('CONTENTFUL_MANAGEMENT_TOKEN is required (a CFPAT- personal access token).');
  process.exit(1);
}

const args = process.argv.slice(2);
function arg(name, fallback = null) {
  const index = args.indexOf(`--${name}`);
  return index === -1 ? fallback : args[index + 1];
}

const spaceId = arg('space');
const environment = arg('environment', 'master');
const entryPath = arg('entry');
const mediaDir = arg('media-dir', process.cwd());

if (!spaceId || !entryPath) {
  console.error('Usage: node scripts/contentful-provision.mjs --space <id> --entry <entry.json> [--media-dir <dir>]');
  process.exit(1);
}

const CONTENT_TYPE = {
  id: 'project',
  name: 'Project',
  description: 'A portfolio project. Content only: how it is presented is decided by the site.',
  displayField: 'title',
  fields: [
    { id: 'title', name: 'Title', type: 'Symbol', required: true },
    {
      id: 'slug',
      name: 'Slug',
      type: 'Symbol',
      required: true,
      validations: [{ unique: true }, { regexp: { pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$' } }],
    },
    { id: 'summary', name: 'Summary', type: 'Text', required: true, validations: [{ size: { max: 400 } }] },
    {
      id: 'category',
      name: 'Category',
      type: 'Symbol',
      required: true,
      validations: [{ in: ['web', 'react-native'] }],
    },
    { id: 'categoryLabel', name: 'Category Label', type: 'Symbol' },
    {
      id: 'status',
      name: 'Status',
      type: 'Symbol',
      required: true,
      validations: [{ in: ['published', 'placeholder'] }],
    },
    { id: 'stack', name: 'Stack', type: 'Array', items: { type: 'Symbol' }, required: true },
    { id: 'role', name: 'Role', type: 'Symbol' },
    { id: 'overview', name: 'Overview', type: 'Text' },
    { id: 'problem', name: 'Problem', type: 'Text', required: true },
    { id: 'solution', name: 'Solution', type: 'Text', required: true },
    { id: 'decisions', name: 'Key Decisions', type: 'Array', items: { type: 'Symbol' } },
    { id: 'challenges', name: 'Challenges', type: 'Array', items: { type: 'Symbol' } },
    { id: 'outcome', name: 'Outcome', type: 'Text' },
    { id: 'confidentialityNote', name: 'Confidentiality Note', type: 'Symbol' },
    { id: 'coverImage', name: 'Cover Image', type: 'Link', linkType: 'Asset' },
    { id: 'gallery', name: 'Gallery', type: 'Array', items: { type: 'Link', linkType: 'Asset' } },
    { id: 'demoVideo', name: 'Demo Video', type: 'Link', linkType: 'Asset' },
    { id: 'liveUrl', name: 'Live URL', type: 'Symbol' },
    { id: 'repositoryUrl', name: 'Repository URL', type: 'Symbol' },
    { id: 'order', name: 'Order', type: 'Integer' },
    { id: 'featured', name: 'Featured', type: 'Boolean' },
  ],
};

async function cma(method, endpoint, body, extraHeaders = {}) {
  const response = await fetch(`${API}${endpoint}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/vnd.contentful.management.v1+json',
      ...extraHeaders,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const text = await response.text();
  const payload = text ? JSON.parse(text) : null;

  if (!response.ok) {
    throw new Error(`${method} ${endpoint} -> ${response.status}: ${text.slice(0, 500)}`);
  }
  return payload;
}


const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Publishes an entity, re-reading its version between attempts: Contentful bumps
 * the version asynchronously while an asset file is being processed.
 */
async function publishWithRetry(endpoint, attempts = 8) {
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const current = await cma('GET', endpoint);
    try {
      return await cma('PUT', `${endpoint}/published`, {}, { 'X-Contentful-Version': current.sys.version });
    } catch (error) {
      lastError = error;
      if (!String(error.message).includes('VersionMismatch')) throw error;
      await sleep(1000);
    }
  }
  throw lastError;
}

async function ensureContentType() {
  const endpoint = `/spaces/${spaceId}/environments/${environment}/content_types/${CONTENT_TYPE.id}`;
  const { id: _id, ...body } = CONTENT_TYPE;

  let existing = null;
  try {
    existing = await cma('GET', endpoint);
  } catch (error) {
    if (!String(error.message).includes('404')) throw error;
  }

  let entity = existing;

  if (!existing) {
    entity = await cma('PUT', endpoint, body);
    console.log(`content type: created ${CONTENT_TYPE.id} v${entity.sys.version}`);
  } else {
    const current = existing.fields.map((field) => field.id).sort().join(',');
    const wanted = CONTENT_TYPE.fields.map((field) => field.id).sort().join(',');
    if (current !== wanted) {
      entity = await cma('PUT', endpoint, body, { 'X-Contentful-Version': existing.sys.version });
      console.log(`content type: updated ${CONTENT_TYPE.id} to v${entity.sys.version}`);
    } else {
      console.log(`content type: ${CONTENT_TYPE.id} fields already match`);
    }
  }

  const published = await cma('GET', `${endpoint}/published`).catch(() => null);
  if (!published) {
    await publishWithRetry(endpoint);
    console.log(`content type: published ${CONTENT_TYPE.id}`);
  } else {
    console.log(`content type: ${CONTENT_TYPE.id} already published`);
  }
}

async function uploadFile(filePath, contentType) {
  const data = await readFile(filePath);
  const response = await fetch(`${UPLOAD_API}/spaces/${spaceId}/uploads`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/octet-stream',
    },
    body: data,
  });

  if (!response.ok) {
    throw new Error(`upload ${path.basename(filePath)} -> ${response.status}: ${(await response.text()).slice(0, 300)}`);
  }

  const payload = await response.json();
  return { uploadId: payload.sys.id, contentType };
}

async function ensureAsset(fileName, title, description, fileContentType) {
  const assets = await cma('GET', `/spaces/${spaceId}/environments/${environment}/assets?limit=100`);
  const match = assets.items.find((asset) => asset.fields?.file?.[LOCALE]?.fileName === fileName);

  const filePath = path.join(mediaDir, fileName);

  if (match) {
    let fresh = await cma('GET', `/spaces/${spaceId}/environments/${environment}/assets/${match.sys.id}`);
    const published = await cma(
      'GET',
      `/spaces/${spaceId}/environments/${environment}/assets/${match.sys.id}/published`
    ).catch(() => null);

    if (published) {
      console.log(`asset: ${fileName} already published`);
      return match.sys.id;
    }

    if (!fresh.fields?.file?.[LOCALE]?.url) {
      await cma(
        'PUT',
        `/spaces/${spaceId}/environments/${environment}/assets/${fresh.sys.id}/files/${LOCALE}/process`,
        {},
        { 'X-Contentful-Version': fresh.sys.version }
      );
      fresh = await cma('GET', `/spaces/${spaceId}/environments/${environment}/assets/${fresh.sys.id}`);
    }

    await publishWithRetry(`/spaces/${spaceId}/environments/${environment}/assets/${fresh.sys.id}`);
    console.log(`asset: published existing ${fileName}`);
    return fresh.sys.id;
  }

  const { uploadId } = await uploadFile(filePath, fileContentType);

  const created = await cma('POST', `/spaces/${spaceId}/environments/${environment}/assets`, {
    fields: {
      title: { [LOCALE]: title },
      description: { [LOCALE]: description },
      file: {
        [LOCALE]: {
          contentType: fileContentType,
          fileName,
          uploadFrom: { sys: { type: 'Link', linkType: 'Upload', id: uploadId } },
        },
      },
    },
  });

  await cma(
    'PUT',
    `/spaces/${spaceId}/environments/${environment}/assets/${created.sys.id}/files/${LOCALE}/process`,
    {},
    { 'X-Contentful-Version': created.sys.version }
  );

  const processed = await cma('GET', `/spaces/${spaceId}/environments/${environment}/assets/${created.sys.id}`);

  const published = await publishWithRetry(`/spaces/${spaceId}/environments/${environment}/assets/${created.sys.id}`);

  console.log(`asset: uploaded and published ${fileName}`);
  return published.sys.id;
}

function toLocalized(value) {
  return { [LOCALE]: value };
}

async function ensureEntry(entry) {
  const { media = [], ...fields } = entry;
  const localizedFields = {};

  for (const [key, value] of Object.entries(fields)) {
    if (key === 'slug') {
      localizedFields.slug = toLocalized(value);
      continue;
    }
    localizedFields[key] = toLocalized(value);
  }

  const assetIds = { gallery: [] };
  for (const item of media) {
    const assetId = await ensureAsset(item.fileName, item.title, item.description, item.contentType);
    if (item.key === 'gallery') {
      assetIds.gallery.push(assetId);
    } else {
      assetIds[item.key] = assetId;
    }
  }

  const link = (id) => ({ sys: { type: 'Link', linkType: 'Asset', id } });

  if (assetIds.cover) localizedFields.coverImage = toLocalized(link(assetIds.cover));
  if (assetIds.demo) localizedFields.demoVideo = toLocalized(link(assetIds.demo));
  if (assetIds.gallery.length) {
    localizedFields.gallery = toLocalized(assetIds.gallery.map(link));
  }

  const entries = await cma(
    'GET',
    `/spaces/${spaceId}/environments/${environment}/entries?content_type=${CONTENT_TYPE.id}&limit=100`
  );
  const existing = entries.items.find((item) => item.fields?.slug?.[LOCALE] === fields.slug);

  let entryId;
  if (existing) {
    const updated = await cma(
      'PUT',
      `/spaces/${spaceId}/environments/${environment}/entries/${existing.sys.id}`,
      { fields: localizedFields },
      { 'X-Contentful-Version': existing.sys.version }
    );
    entryId = updated.sys.id;
    console.log(`entry: updated ${fields.slug}`);
  } else {
    const created = await cma(
      'POST',
      `/spaces/${spaceId}/environments/${environment}/entries`,
      { fields: localizedFields },
      { 'X-Contentful-Content-Type': CONTENT_TYPE.id }
    );
    entryId = created.sys.id;
    console.log(`entry: created ${fields.slug}`);
  }

  await publishWithRetry(`/spaces/${spaceId}/environments/${environment}/entries/${entryId}`);
  console.log(`entry: published ${fields.slug} (${entryId})`);
  return entryId;
}

async function ensureApiKey() {
  const endpoint = `/spaces/${spaceId}/api_keys`;
  const keys = await cma('GET', endpoint);
  const existing = keys.items[0];

  if (existing) {
    console.log(`api key: reusing ${existing.sys.id}`);
    return existing.accessToken;
  }

  const created = await cma('POST', endpoint, { name: 'Portfolio site (delivery)' });
  console.log('api key: created Portfolio site (delivery)');
  return created.accessToken;
}

async function main() {
  await ensureContentType();

  const entry = JSON.parse(await readFile(entryPath, 'utf8'));
  const entryId = await ensureEntry(entry);

  const deliveryToken = await ensureApiKey();

  console.log('\n--- paste into the site environment ---');
  console.log(`CONTENTFUL_SPACE_ID=${spaceId}`);
  console.log(`CONTENTFUL_ENVIRONMENT=${environment}`);
  console.log(`CONTENTFUL_ACCESS_TOKEN=${deliveryToken}`);
  console.log(`entry id: ${entryId}`);
}

main().catch((error) => {
  console.error(error.message ?? error);
  process.exit(1);
});
