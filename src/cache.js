// A two-layer cache: memory first, then JSON files in /data.
//
// Think of a chef: ingredients on the counter (memory) are fastest, the
// fridge (disk) survives closing time (a server restart), and going to the
// shop (the API) is slow, so we only do it when both are empty or too old.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const DATA_DIR = path.join(import.meta.dirname, '..', 'data');

const memory = new Map();  // key → { savedAt, value }
const pending = new Map(); // key → a load that is still running

function fileFor(key) {
  return path.join(DATA_DIR, `${key}.json`);
}

// Returns { savedAt, value } or null if we have nothing stored under this key.
export async function readCache(key) {
  if (memory.has(key)) return memory.get(key);
  try {
    const entry = JSON.parse(await readFile(fileFor(key), 'utf8'));
    memory.set(key, entry);
    return entry;
  } catch {
    return null; // no file yet (or an unreadable one): same as "not cached"
  }
}

export async function writeCache(key, value) {
  const entry = { savedAt: Date.now(), value };
  memory.set(key, entry);
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(fileFor(key), JSON.stringify(entry), 'utf8');
}

// The main helper: "give me `key`; if it is missing or older than maxAgeMs,
// run `load` to get a fresh value and remember it".
//   - maxAgeMs can be Infinity for things that never change.
//   - If `load` fails but we have an old copy, we return the old copy:
//     slightly stale data beats an error page.
//   - If `load` returns null ("not found"), nothing is stored.
export async function cached(key, maxAgeMs, load) {
  const entry = await readCache(key);
  if (entry && Date.now() - entry.savedAt < maxAgeMs) return entry.value;

  // If two requests ask for the same thing at once, the second one waits
  // for the first one's load instead of starting a duplicate.
  if (pending.has(key)) return pending.get(key);

  const loading = (async () => {
    try {
      const value = await load();
      if (value != null) await writeCache(key, value);
      return value;
    } catch (error) {
      if (!entry) throw error;
      console.warn(`Could not refresh "${key}", using the saved copy: ${error.message}`);
      return entry.value;
    } finally {
      pending.delete(key);
    }
  })();

  pending.set(key, loading);
  return loading;
}
