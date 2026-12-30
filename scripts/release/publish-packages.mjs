#!/usr/bin/env bun
import process from 'node:process';

import {
  getFixedPackageVersion,
  getPackageInfos,
  getReleaseChannel,
  isTruthy,
  logStep,
  publishPackage,
  validateVersion,
} from './lib.mjs';

const expectedVersion = process.argv[2] ? validateVersion(process.argv[2]) : null;
const dryRun = isTruthy(process.env.RELEASE_DRY_RUN) || process.argv.includes('--dry-run');

const packageInfos = getPackageInfos();
const version = getFixedPackageVersion(packageInfos);

if (expectedVersion && version !== expectedVersion) {
  throw new Error(`Package manifests are stamped as ${version}, but publish expected ${expectedVersion}.`);
}

const channel = getReleaseChannel(version);

logStep(`Publishing @gqlts packages at ${version} to npm "${channel}"${dryRun ? ' (dry run)' : ''}`);

for (const packageInfo of packageInfos) {
  console.log(`\nPublishing ${packageInfo.name}@${version}`);
  publishPackage(packageInfo, channel, { dryRun });
}
