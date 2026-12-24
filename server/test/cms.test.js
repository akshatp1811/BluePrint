import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { createApp } from '../src/app.js';
import { createSeed } from '../src/seed.js';
import { openDatabase, published } from '../src/db.js';
import { validateContent } from '../src/validation.js';
import * as original from '../../src/data/seed.js';

async function fixture(t, options = {}) {
  const dataDir = await mkdtemp(join(tmpdir(), 'blueprint-cms-test-'));
  const app = await createApp({ dataDir, ...options });
  t.after(async () => { await app.close(); await rm(dataDir, { recursive: true, force: true }); });
  const response = await app.inject({ method: 'POST', url: '/api/v1/admin/auth/setup', payload: { email: 'owner@example.test', password: 'a-secure-test-password' } });
  const cookie = response.headers['set-cookie']?.split(';')[0]; const csrf = response.json().csrf;
  const request = (method, url, payload, extra = {}) => app.inject({ method, url, payload, headers: { cookie, 'x-csrf-token': csrf, ...extra } });
  return { app, dataDir, request, cookie, csrf };
}

test('seed preserves every original project, studio value and initial visible selection', () => {
  const seed = createSeed(); assert.equal(seed.projects.length, 7); assert.equal(seed.team.length, 6);
  for (const [key, value] of Object.entries(original)) {
    if (key === 'projects') assert.deepEqual(seed.projects.map(({ _key, heroAlt, hidden, ...p }) => p), value);
    else assert.deepEqual(seed[key], value);
  }
  assert.deepEqual(seed.copy.home.featuredIds, original.projects.slice(0, 3).map(p => p.id));
  assert.equal(seed.copy.about.visibleTeamCount, 4);
  assert.deepEqual(seed.categories, ['Interiors', 'Architecture', 'Commercial']);
  assert.deepEqual(validateContent(seed, true), []);
});

test('private drafts require authentication and writes require CSRF', async t => {
  const { app, cookie } = await fixture(t);
  assert.equal((await app.inject('/api/v1/admin/draft')).statusCode, 401);
  assert.equal((await app.inject('/api/v1/admin/preview')).statusCode, 401);
  assert.equal((await app.inject({ method: 'POST', url: '/api/v1/admin/publish', payload: { version: 1 }, headers: { cookie } })).statusCode, 403);
  assert.equal((await app.inject({ method: 'POST', url: '/api/v1/admin/auth/setup', payload: { email: 'other@example.test', password: 'a-secure-test-password' } })).statusCode, 409);
  assert.equal((await app.inject({ method: 'POST', url: '/api/v1/admin/auth/login', payload: { email: 'owner@example.test', password: 'a-secure-test-password' }, headers: { origin: 'https://untrusted.example' } })).statusCode, 403);
});

test('draft changes stay private, stale edits conflict, and publication updates live content', async t => {
  const { app, request } = await fixture(t);
  const draft = (await request('GET', '/api/v1/admin/draft')).json(); const originalTitle = draft.content.projects[0].title;
  draft.content.projects[0].title = 'Edited <script>title</script>';
  assert.equal((await request('PUT', '/api/v1/admin/draft', { version: draft.version, content: draft.content })).statusCode, 200);
  assert.equal((await app.inject('/api/v1/public/site')).json().content.projects[0].title, originalTitle);
  assert.equal((await request('PUT', '/api/v1/admin/draft', { version: draft.version, content: draft.content })).statusCode, 409);
  assert.equal((await request('POST', '/api/v1/admin/publish', { version: draft.version })).statusCode, 409);
  assert.equal((await request('POST', '/api/v1/admin/publish', { version: draft.version + 1 })).statusCode, 200);
  assert.equal((await app.inject('/api/v1/public/site')).json().content.projects[0].title, 'Edited <script>title</script>');
  const html = await app.inject(`/project/${draft.content.projects[0].id}`);
  if (html.statusCode === 200) { assert.ok(html.body.includes('&lt;script&gt;')); assert.ok(!html.body.includes('<script>title</script>')); }
});

test('invalid shape, duplicate slugs and unsafe image URLs cannot enter the draft', async t => {
  const { request } = await fixture(t);
  const draft = (await request('GET', '/api/v1/admin/draft')).json();
  for (const mutate of [c => { c.projects = {}; }, c => { c.copy.home = {}; }, c => { c.projects[1].id = c.projects[0].id; }, c => { c.projects[0].heroImage = 'javascript:alert(1)'; }, c => { c.copy.home.workUrl = '//untrusted.example'; }, c => { c.team[0].image = '/assets/../secret'; }]) {
    const content = structuredClone(draft.content); mutate(content);
    assert.equal((await request('PUT', '/api/v1/admin/draft', { version: draft.version, content })).statusCode, 400);
  }
  assert.equal((await request('GET', '/api/v1/admin/draft')).json().version, draft.version);
});

test('projects support empty and large galleries, optional comparisons, hiding and old-slug redirects', async t => {
  const { app, request } = await fixture(t);
  const draft = (await request('GET', '/api/v1/admin/draft')).json(); const oldSlug = draft.content.projects[0].id;
  draft.content.projects[0].id = 'renamed-project'; draft.content.copy.home.featuredIds[0] = 'renamed-project';
  draft.content.projects[0].galleryImages = []; draft.content.projects[0].story = []; draft.content.projects[0].comparison = null;
  draft.content.projects[1].galleryImages = Array.from({ length: 100 }, (_, i) => ({ url: '/assets/projects/azure_int.jpg', caption: `Photograph ${i}` }));
  draft.content.projects[2].hidden = true;
  assert.equal((await request('PUT', '/api/v1/admin/draft', { version: draft.version, content: draft.content })).statusCode, 200);
  assert.equal((await request('POST', '/api/v1/admin/publish', { version: draft.version + 1 })).statusCode, 200);
  assert.equal((await app.inject('/api/v1/public/projects/renamed-project')).json().project.galleryImages.length, 0);
  assert.equal((await app.inject(`/api/v1/public/projects/${draft.content.projects[1].id}`)).json().project.galleryImages.length, 100);
  assert.equal((await app.inject(`/api/v1/public/projects/${oldSlug}`)).statusCode, 308);
  assert.equal((await app.inject(`/api/v1/public/projects/${draft.content.projects[2].id}`)).statusCode, 404);
  const live = (await app.inject('/api/v1/public/site')).json(); assert.equal(live.content.projects.length, 6); assert.ok(!('galleryImages' in live.content.projects[1]));
});

test('restore changes the draft only, and public ETags change with publication', async t => {
  const { app, request } = await fixture(t);
  const before = await app.inject('/api/v1/public/site');
  assert.equal((await app.inject({ url: '/api/v1/public/site', headers: { 'if-none-match': before.headers.etag } })).statusCode, 304);
  const draft = (await request('GET', '/api/v1/admin/draft')).json(); draft.content.copy.home.workHeading = 'Changed';
  await request('PUT', '/api/v1/admin/draft', { version: 1, content: draft.content }); await request('POST', '/api/v1/admin/publish', { version: 2 });
  assert.notEqual((await app.inject('/api/v1/public/site')).headers.etag, before.headers.etag);
  assert.equal((await request('POST', '/api/v1/admin/restore/1', { version: 2 })).statusCode, 200);
  assert.equal((await app.inject('/api/v1/public/site')).json().content.copy.home.workHeading, 'Changed');
  assert.equal((await request('GET', '/api/v1/admin/draft')).json().content.copy.home.workHeading, 'Selected Work');
});

test('enquiries are durably saved, validated and absent from public content', async t => {
  const { app, request } = await fixture(t);
  const payload = { name: '<b>Visitor</b>', email: 'visitor@example.test', discipline: 'Interiors', message: 'A project brief' };
  assert.equal((await app.inject({ method: 'POST', url: '/api/v1/public/enquiries', payload })).statusCode, 201);
  assert.equal((await request('GET', '/api/v1/admin/enquiries')).json().items.length, 1);
  assert.ok(!(await app.inject('/api/v1/public/site')).body.includes('visitor@example.test'));
  assert.equal((await app.inject({ method: 'POST', url: '/api/v1/public/enquiries', payload: { ...payload, discipline: 'invalid' } })).statusCode, 400);
  assert.equal((await app.inject({ method: 'POST', url: '/api/v1/public/enquiries', payload: { ...payload, website: 'spam' } })).statusCode, 200);
  assert.equal((await request('GET', '/api/v1/admin/enquiries')).json().items.length, 1);
  const { items: [{ id }], counts } = (await request('GET', '/api/v1/admin/enquiries')).json(); assert.deepEqual(counts, { new: 1 });
  assert.equal((await request('PATCH', `/api/v1/admin/enquiries/${id}`, { status: 'closed' })).statusCode, 200);
  assert.deepEqual((await request('GET', '/api/v1/admin/enquiries')).json().counts, { closed: 1 });
  assert.equal((await app.inject('/api/v1/admin/enquiries')).statusCode, 401);
});

test('uploaded images stay private until publication, and retained references block deletion', async t => {
  const { app, request, cookie, csrf } = await fixture(t);
  const bytes = await sharp({ create: { width: 40, height: 20, channels: 3, background: '#123456' } }).png().toBuffer();
  const boundary = 'blueprint-boundary';
  const payload = Buffer.concat([Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="test.png"\r\nContent-Type: image/png\r\n\r\n`), bytes, Buffer.from(`\r\n--${boundary}--\r\n`)]);
  const uploaded = await app.inject({ method: 'POST', url: '/api/v1/admin/media', payload, headers: { cookie, 'x-csrf-token': csrf, 'content-type': `multipart/form-data; boundary=${boundary}` } });
  assert.equal(uploaded.statusCode, 201, uploaded.body); const asset = uploaded.json();
  assert.equal((await app.inject(asset.url)).statusCode, 404);
  assert.equal((await request('GET', asset.url.replace('/media/', '/api/v1/admin/media-file/'))).statusCode, 200);
  const draft = (await request('GET', '/api/v1/admin/draft')).json(); draft.content.projects[0].heroImage = asset.url;
  await request('PUT', '/api/v1/admin/draft', { version: 1, content: draft.content });
  assert.equal((await request('DELETE', `/api/v1/admin/media/${asset.id}`)).statusCode, 409);
  await request('POST', '/api/v1/admin/publish', { version: 2 }); assert.equal((await app.inject(asset.url)).statusCode, 200);
});

test('production disables first-owner web setup', async t => {
  const { app } = await fixture(t, { production: true });
  assert.equal((await app.inject('/api/v1/admin/auth/status')).json().setupAvailable, false);
  assert.equal((await app.inject({ method: 'POST', url: '/api/v1/admin/auth/setup', payload: { email: 'owner@example.test', password: 'a-secure-test-password' } })).statusCode, 403);
});

test('uploaded videos stay private until published on the home reel, then stream in ranges', async t => {
  const { app, request, cookie, csrf } = await fixture(t);
  const boundary = 'blueprint-boundary';
  const upload = bytes => app.inject({ method: 'POST', url: '/api/v1/admin/media/video', payload: Buffer.concat([Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="reel.mp4"\r\nContent-Type: video/mp4\r\n\r\n`), bytes, Buffer.from(`\r\n--${boundary}--\r\n`)]), headers: { cookie, 'x-csrf-token': csrf, 'content-type': `multipart/form-data; boundary=${boundary}` } });
  assert.equal((await upload(Buffer.from('not a video at all'))).statusCode, 400);
  const bytes = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(88, 7)]);
  const uploaded = await upload(bytes); assert.equal(uploaded.statusCode, 201, uploaded.body); const asset = uploaded.json();
  assert.equal((await app.inject(asset.url)).statusCode, 404);
  const previewUrl = asset.url.replace('/media/', '/api/v1/admin/media-file/');
  assert.equal((await app.inject(previewUrl)).statusCode, 401); assert.equal((await request('GET', previewUrl)).statusCode, 200);
  const draft = (await request('GET', '/api/v1/admin/draft')).json();
  draft.content.copy.home.reel.videoUrl = 'https://example.test/reel.mp4';
  assert.equal((await request('PUT', '/api/v1/admin/draft', { version: 1, content: draft.content })).statusCode, 400);
  draft.content.copy.home.reel.videoUrl = asset.url;
  assert.equal((await request('PUT', '/api/v1/admin/draft', { version: 1, content: draft.content })).statusCode, 200);
  assert.equal((await request('DELETE', `/api/v1/admin/media/${asset.id}`)).statusCode, 409);
  assert.equal((await request('POST', '/api/v1/admin/publish', { version: 2 })).statusCode, 200);
  const full = await app.inject(asset.url); assert.equal(full.statusCode, 200); assert.deepEqual(full.rawPayload, bytes);
  const part = await app.inject({ url: asset.url, headers: { range: 'bytes=4-7' } });
  assert.equal(part.statusCode, 206); assert.equal(part.body, 'ftyp'); assert.equal(part.headers['content-range'], 'bytes 4-7/100');
  assert.equal((await app.inject({ url: asset.url, headers: { range: 'bytes=500-' } })).statusCode, 416);
});

test('drafts saved before the home reel existed gain its fields and still validate', async t => {
  const { app, request } = await fixture(t);
  const content = JSON.parse(app.db.prepare('SELECT content FROM draft').get().content); for (const key of ['reel', 'reviews', 'readReview']) delete content.copy.home[key];
  app.db.prepare('UPDATE draft SET content=?').run(JSON.stringify(content));
  assert.equal((await request('POST', '/api/v1/admin/publish', { version: 1 })).statusCode, 200);
  const { home } = (await app.inject('/api/v1/public/site')).json().content.copy; assert.equal(home.reviews.length, 9); assert.ok(home.reel.linkedinUrl);
  const draft = (await request('GET', '/api/v1/admin/draft')).json(); assert.equal(draft.content.copy.home.reel.videoUrl, '');
  assert.equal((await request('PUT', '/api/v1/admin/draft', { version: 1, content: draft.content })).statusCode, 200);
});

test('the enquiry spelling correction runs once and keeps other content and history', async t => {
  const dataDir = await mkdtemp(join(tmpdir(), 'blueprint-spelling-test-')); const file = join(dataDir, 'content.sqlite');
  t.after(() => rm(dataDir, { recursive: true, force: true }));
  let db = openDatabase(file); const old = createSeed();
  Object.assign(old.copy.contact, { eyebrow: 'INQUIRIES', enquiryLabel: 'My own label', submit: 'Send Inquiry' }); old.projects[0].title = 'Live title';
  const draft = structuredClone(old); draft.projects[0].title = 'Unpublished title';
  db.prepare('UPDATE publications SET content=?').run(JSON.stringify(old)); db.prepare('UPDATE draft SET content=?').run(JSON.stringify(draft)); db.prepare('DELETE FROM migrations WHERE version=2').run(); db.close();
  for (let run = 0; run < 2; run++) {
    db = openDatabase(file); const live = JSON.parse(published(db).content); const saved = db.prepare('SELECT * FROM draft').get();
    const expected = { eyebrow: 'ENQUIRIES', enquiryLabel: 'My own label', submit: 'Send Enquiry' };
    assert.deepEqual(live, { ...old, copy: { ...old.copy, contact: { ...old.copy.contact, ...expected } } });
    assert.equal(JSON.parse(saved.content).projects[0].title, 'Unpublished title'); assert.equal(JSON.parse(saved.content).copy.contact.submit, 'Send Enquiry'); assert.equal(saved.version, 2);
    assert.deepEqual(db.prepare('SELECT content FROM publications ORDER BY id').all().map(row => JSON.parse(row.content).copy.contact.submit), ['Send Inquiry', 'Send Enquiry']);
    db.close();
  }
});

test('the placeholder contact details are replaced once and CMS edits are kept', async t => {
  const dataDir = await mkdtemp(join(tmpdir(), 'blueprint-contact-test-')); const file = join(dataDir, 'content.sqlite');
  t.after(() => rm(dataDir, { recursive: true, force: true }));
  let db = openDatabase(file); const old = createSeed(); const placeholder = { phone: '+91 98765 43210', email: 'hello@blueprintstudio.in' };
  Object.assign(old.studioInfo.contact, placeholder); const draft = structuredClone(old); draft.studioInfo.contact.phone = '+91 11111 11111';
  db.prepare('UPDATE publications SET content=?').run(JSON.stringify(old)); db.prepare('UPDATE draft SET content=?').run(JSON.stringify(draft)); db.prepare('DELETE FROM migrations WHERE version=3').run(); db.close();
  for (let run = 0; run < 2; run++) {
    db = openDatabase(file); const saved = db.prepare('SELECT * FROM draft').get(); const { contact } = old.studioInfo;
    assert.deepEqual(JSON.parse(published(db).content), { ...old, studioInfo: { ...old.studioInfo, contact: { ...contact, phone: '+91 9792203351', email: 'blueprintdesignstudio25@gmail.com' } } });
    assert.deepEqual(JSON.parse(saved.content).studioInfo.contact, { ...contact, phone: '+91 11111 11111', email: 'blueprintdesignstudio25@gmail.com' }); assert.equal(saved.version, 2);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM publications').get().n, 2);
    db.close();
  }
});

test('Selected Work is turned off once and later CMS changes are kept', async t => {
  const dataDir = await mkdtemp(join(tmpdir(), 'blueprint-work-test-')); const file = join(dataDir, 'content.sqlite');
  t.after(() => rm(dataDir, { recursive: true, force: true }));
  let db = openDatabase(file); const old = createSeed(); delete old.copy.home.showSelectedWork; const draft = structuredClone(old); draft.copy.home.workHeading = 'Unpublished edit';
  db.prepare('UPDATE publications SET content=?').run(JSON.stringify(old)); db.prepare('UPDATE draft SET content=?').run(JSON.stringify(draft)); db.prepare('DELETE FROM migrations WHERE version=4').run(); db.close();
  db = openDatabase(file); const live = JSON.parse(published(db).content); const saved = JSON.parse(db.prepare('SELECT content FROM draft').get().content);
  assert.deepEqual(live, { ...old, copy: { ...old.copy, home: { ...old.copy.home, showSelectedWork: false } } });
  assert.deepEqual(saved, { ...draft, copy: { ...draft.copy, home: { ...draft.copy.home, showSelectedWork: false } } });
  saved.copy.home.showSelectedWork = true; db.prepare('UPDATE draft SET content=?').run(JSON.stringify(saved)); db.close();
  db = openDatabase(file); assert.equal(JSON.parse(db.prepare('SELECT content FROM draft').get().content).copy.home.showSelectedWork, true); db.close();
});
