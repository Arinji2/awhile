#!/usr/bin/env node

/**
 * Update the app's marketing version in both app.json and package.json.
 *
 * Usage: pnpm version:bump 1.1.0
 *
 * Native build numbers are assigned by CI (GitHub run number) and must not be
 * bumped by hand.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const next = process.argv[2];
const semver =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;

if (!next || !semver.test(next)) {
  console.error('Usage: pnpm version:bump <semver>   (for example: 1.1.0)');
  process.exit(1);
}

const appJsonPath = join(root, 'app.json');
const packageJsonPath = join(root, 'package.json');

for (const file of [appJsonPath, packageJsonPath]) {
  const json = JSON.parse(readFileSync(file, 'utf8'));
  if (file === appJsonPath) {
    if (!json.expo) {
      console.error('app.json does not contain an "expo" configuration object.');
      process.exit(1);
    }
    json.expo.version = next;
  } else {
    json.version = next;
  }
  writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`);
}

console.log(`Updated Awhile version to ${next} in app.json and package.json.`);
