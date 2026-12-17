#!/usr/bin/env node
/**
 * Faith Companion — Seed Firestore `booksConfig/catalog` from LiteratureBuild/r2/books-catalog-seed.json
 *
 * Usage:
 *   node scripts/seed-books-firestore.mjs [--seed=../LiteratureBuild/r2/books-catalog-seed.json] [--dry-run]
 *
 * Signs in as Admin using Firebase Email/Password (read from terminal prompt or FC_ADMIN_EMAIL/FC_ADMIN_PASSWORD env)
 * and publishes booksConfig/catalog cleanly without manual typing in Firebase Console.
 */

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { fileURLToPath } from 'node:url';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { getFirestore, doc, setDoc, serverTimestamp } from 'firebase/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

function parseFirebaseConfig() {
  const cfgPath = path.join(REPO_ROOT, 'src', 'config', 'firebase.js');
  const src = fs.readFileSync(cfgPath, 'utf8');
  const extract = (key) => {
    const m = src.match(new RegExp(`${key}\\s*:\\s*["']([^"']+)["']`));
    if (!m) throw new Error(`Could not find "${key}" in src/config/firebase.js`);
    return m[1];
  };
  return {
    apiKey: extract('apiKey'),
    authDomain: extract('authDomain'),
    projectId: extract('projectId'),
    storageBucket: extract('storageBucket'),
    messagingSenderId: extract('messagingSenderId'),
    appId: extract('appId'),
  };
}

function stripUndefined(val) {
  if (Array.isArray(val)) return val.map(stripUndefined);
  if (val && typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) out[k] = stripUndefined(v);
    }
    return out;
  }
  return val;
}

async function main() {
  const args = process.argv.slice(2);
  let seedPath = path.resolve(REPO_ROOT, '..', 'LiteratureBuild', 'r2', 'books-catalog-seed.json');
  let dryRun = false;

  for (const a of args) {
    if (a.startsWith('--seed=')) seedPath = path.resolve(a.slice(7));
    else if (a === '--dry-run') dryRun = true;
  }

  if (!fs.existsSync(seedPath)) {
    throw new Error(`Missing seed file: ${seedPath}. Run "npm run books:build" first.`);
  }

  const rawSeed = JSON.parse(fs.readFileSync(seedPath, 'utf8').replace(/^\uFEFF/, ''));
  const cleanSeed = stripUndefined(rawSeed);
  const bookList = Array.isArray(cleanSeed.books)
    ? cleanSeed.books
    : Object.values(cleanSeed.books || {});
  console.log(`Loaded ${bookList.length} books from ${seedPath} (catalogVersion ${cleanSeed.catalogVersion}).`);

  if (dryRun) {
    console.log('[dry-run] Validated Firestore payload cleanly. Target doc: booksConfig/catalog');
    return;
  }

  let email = process.env.FC_ADMIN_EMAIL || '';
  let password = process.env.FC_ADMIN_PASSWORD || '';

  if (!email || !password) {
    const rl = readline.createInterface({ input, output });
    try {
      if (!email) email = (await rl.question('Admin Email (e.g. boddupraveen99@gmail.com): ')).trim();
      if (!password) password = (await rl.question('Admin Password: ')).trim();
    } finally {
      rl.close();
    }
  }

  if (!email || !password) {
    throw new Error('Admin email and password are required.');
  }

  const app = initializeApp(parseFirebaseConfig());
  const auth = getAuth(app);
  const db = getFirestore(app);

  console.log(`Signing in as ${email}...`);
  await signInWithEmailAndPassword(auth, email, password);

  console.log('Publishing booksConfig/catalog to Firestore...');
  await setDoc(doc(db, 'booksConfig', 'catalog'), {
    ...cleanSeed,
    updatedAt: serverTimestamp(),
  });

  console.log('✓ Successfully seeded booksConfig/catalog in Firestore!');
  process.exit(0);
}

main().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
