#!/usr/bin/env node

/**
 * Stamp the generated native projects' build numbers into app.json before
 * `expo prebuild` runs. CI passes BUILD_NUMBER (the GitHub run number); Expo
 * copies the values into android/app/build.gradle and the iOS Info.plist.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const appJsonPath = join(root, 'app.json');
const rawBuild = process.env.BUILD_NUMBER;

if (!rawBuild || !/^\d+$/.test(rawBuild)) {
  console.error('BUILD_NUMBER must be a positive integer, received:', rawBuild);
  process.exit(1);
}

const build = Number(rawBuild);
if (!Number.isSafeInteger(build) || build < 1 || build > 2_100_000_000) {
  console.error('BUILD_NUMBER must be between 1 and 2100000000, received:', build);
  process.exit(1);
}

const config = JSON.parse(readFileSync(appJsonPath, 'utf8'));
if (!config.expo) {
  console.error('app.json does not contain an "expo" configuration object.');
  process.exit(1);
}

config.expo.ios = { ...config.expo.ios, buildNumber: String(build) };
config.expo.android = { ...config.expo.android, versionCode: build };

writeFileSync(appJsonPath, `${JSON.stringify(config, null, 2)}\n`);

console.log(
  `Stamped Awhile ${config.expo.version} with build number ${build} ` +
    `(iOS buildNumber, Android versionCode).`
);
