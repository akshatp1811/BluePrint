import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { resolveDataDir } from '../src/data-store.js';

const site = '/home/u1/domains/example.in';
const checkout = `${site}/hbuilds/versions/abc/nodejs`;

test('deployed data stays beside hbuilds regardless of environment', () => {
  const expected = `${site}/blueprint-cms-data`;
  for (const env of [{}, { HOME: '/elsewhere' }, { NODE_ENV: 'production', HOME: site }]) assert.equal(resolveDataDir({ checkout, env }), expected);
  assert.equal(resolveDataDir({ checkout: `${site}/hbuilds/current/nodejs`, env: {} }), expected);
  assert.equal(resolveDataDir({ checkout: '/work/site', env: {} }), '/work/site/.cms');
  assert.equal(resolveDataDir({ checkout, env: { CMS_DATA_DIR: '/data/cms' } }), '/data/cms');
  assert.throws(() => resolveDataDir({ checkout, env: { CMS_DATA_DIR: `${checkout}/.cms` } }), /outside the deployment/);
  assert.throws(() => resolveDataDir({ checkout: '/srv/app', env: { NODE_ENV: 'production', CMS_DATA_DIR: '/srv/app/data' } }), /outside the deployment/);
});

test('published content survives restarts and loss of the database file', async t => {
  const dataDir = await mkdtemp(join(tmpdir(), 'blueprint-store-test-'));
  let app = await createApp({ dataDir });
  t.after(async () => { await app.close(); await rm(dataDir, { recursive: true, force: true }); });
  const setup = await app.inject({ method: 'POST', url: '/api/v1/admin/auth/setup', payload: { email: 'owner@example.test', password: 'a-secure-test-password' } });
  const headers = { cookie: setup.headers['set-cookie'].split(';')[0], 'x-csrf-token': setup.json().csrf };
  const { content } = (await app.inject({ url: '/api/v1/admin/draft', headers })).json();
  content.projects = [{ ...content.projects[0], id: 'cms-only-project', _key: 'cms-only-project', title: 'CMS only' }];
  content.copy.home.featuredIds = ['cms-only-project'];
  assert.equal((await app.inject({ method: 'PUT', url: '/api/v1/admin/draft', headers, payload: { version: 1, content } })).statusCode, 200);
  assert.equal((await app.inject({ method: 'POST', url: '/api/v1/admin/publish', headers, payload: { version: 2 } })).statusCode, 200);
  const live = async () => (await app.inject('/api/v1/public/site')).json().content.projects.map(p => p.id);

  await app.close(); app = await createApp({ dataDir });
  assert.deepEqual(await live(), ['cms-only-project']);
  assert.equal((await readdir(join(dataDir, 'backups/auto'))).length, 2);

  await app.close();
  for (const suffix of ['', '-wal', '-shm']) await rm(join(dataDir, `content.sqlite${suffix}`), { force: true });
  app = await createApp({ dataDir });
  assert.deepEqual(await live(), ['cms-only-project']);
  assert.equal((await app.inject({ url: '/api/v1/admin/draft', headers })).statusCode, 401);
});
