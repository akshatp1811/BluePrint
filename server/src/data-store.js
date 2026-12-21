import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { rename, rm } from 'node:fs/promises';
import { dirname, isAbsolute, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const KEEP_SNAPSHOTS = 30;
const SNAPSHOT_MAX_AGE = 24 * 60 * 60 * 1000;
const snapshotPattern = /^(\d+)-p(\d+)-d(\d+)\.sqlite$/;

// Hostinger builds every deployment in <site>/hbuilds/versions/<id> and deletes old ones,
// so CMS data must never live below hbuilds. The checkout location identifies the site folder
// even if NODE_ENV or HOME changes between deployments.
export function resolveDataDir({ checkout = root, env = process.env, production = env.NODE_ENV === 'production' } = {}) {
  const marker = `${sep}hbuilds${sep}`;
  const deployment = checkout.indexOf(marker);
  if (env.CMS_DATA_DIR) {
    if (production && !isAbsolute(env.CMS_DATA_DIR)) throw new Error('CMS_DATA_DIR must be an absolute path in production');
    const dataDir = resolve(env.CMS_DATA_DIR);
    if (`${dataDir}${sep}`.includes(marker) || (production && `${dataDir}${sep}`.startsWith(`${checkout}${sep}`))) {
      throw new Error('CMS_DATA_DIR must be outside the deployment checkout, which is replaced on every deployment');
    }
    return dataDir;
  }
  if (deployment !== -1) return join(checkout.slice(0, deployment), 'blueprint-cms-data');
  if (!production) return join(checkout, '.cms');
  if (!env.HOME) throw new Error('CMS_DATA_DIR or HOME must be available for persistent production storage');
  return join(env.HOME, 'blueprint-cms-data');
}

const snapshotDir = dataDir => join(dataDir, 'backups', 'auto');
function listSnapshots(dataDir) {
  if (!existsSync(snapshotDir(dataDir))) return [];
  return readdirSync(snapshotDir(dataDir)).map(name => name.match(snapshotPattern)).filter(Boolean)
    .map(([name, time, publication, draft]) => ({ name, time: Number(time), publication: Number(publication), draft: Number(draft) }))
    .sort((a, b) => b.time - a.time);
}

// A missing database with snapshots beside it means lost data, not a new installation.
// Recover the newest snapshot instead of letting openDatabase fill in the seed content.
export function recoverDatabase(dataDir) {
  const filename = join(dataDir, 'content.sqlite');
  const latest = listSnapshots(dataDir)[0];
  if (existsSync(filename) || !latest) return null;
  for (const suffix of ['-wal', '-shm']) rmSync(`${filename}${suffix}`, { force: true });
  copyFileSync(join(snapshotDir(dataDir), latest.name), `${filename}.partial`);
  renameSync(`${filename}.partial`, filename);
  return latest.name;
}

export function createSnapshots(db, dataDir) {
  let queue = Promise.resolve();
  async function save(ifNeeded) {
    const state = db.prepare("SELECT d.version AS draft, CAST(s.value AS INTEGER) AS publication FROM draft d, settings s WHERE d.id=1 AND s.key='activePublication'").get();
    const latest = listSnapshots(dataDir)[0];
    if (ifNeeded && latest && latest.draft === state.draft && latest.publication === state.publication && Date.now() - latest.time < SNAPSHOT_MAX_AGE) return;
    const directory = snapshotDir(dataDir); mkdirSync(directory, { recursive: true });
    const target = join(directory, `${Math.max(Date.now(), (latest?.time || 0) + 1)}-p${state.publication}-d${state.draft}.sqlite`);
    try { await db.backup(`${target}.partial`); await rename(`${target}.partial`, target); }
    catch (err) { await rm(`${target}.partial`, { force: true }); throw err; }
    for (const old of listSnapshots(dataDir).slice(KEEP_SNAPSHOTS)) await rm(join(directory, old.name), { force: true });
  }
  return ({ ifNeeded = false } = {}) => { const run = queue.then(() => save(ifNeeded)); queue = run.catch(() => {}); return run; };
}
