import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import test from 'node:test';
import { requiredVersions, verifyDependencyTree } from './verify-mobile-dependency-tree.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rootPackage = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const mobilePackage = JSON.parse(readFileSync(path.join(root, 'apps/mobile/package.json'), 'utf8'));
const nativeWorkflow = readFileSync(path.join(root, '.github/workflows/native-shells-ci.yml'), 'utf8');
const releaseWorkflow = readFileSync(path.join(root, '.github/workflows/release-policy.yml'), 'utf8');

const patchedTree = {
  dependencies: {
    plist: { version: requiredVersions.plist },
    expo: {
      version: '58.0.0',
      dependencies: {
        glob: { version: requiredVersions.glob, dependencies: { minimatch: { version: requiredVersions.minimatch } } },
      },
    },
  },
};

test('root workspace pins patched glob and minimatch versions', () => {
  assert.equal(rootPackage.overrides?.glob, requiredVersions.glob);
  assert.equal(rootPackage.overrides?.minimatch, requiredVersions.minimatch);
  assert.equal(rootPackage.overrides?.plist, requiredVersions.plist);
});

test('Expo SDK and React Native versions match the validated SDK 58 patch line', () => {
  assert.equal(mobilePackage.dependencies.expo, '~58.1.2');
  assert.equal(mobilePackage.dependencies['react-native'], '0.88.2');
  assert.equal(mobilePackage.dependencies.react, '19.3.0');
});

test('dependency verifier accepts a fully patched nested tree', () => {
  assert.doesNotThrow(() => verifyDependencyTree(patchedTree));
});

test('dependency verifier accepts a tree without either targeted package', () => {
  assert.deepEqual(verifyDependencyTree({ dependencies: { plist: { version: requiredVersions.plist } } }), { glob: [], minimatch: [], plist: [requiredVersions.plist] });
});

test('dependency verifier rejects vulnerable glob versions', () => {
  const tree = structuredClone(patchedTree);
  tree.dependencies.expo.dependencies.glob.version = '14.0.1';
  assert.throws(() => verifyDependencyTree(tree), /glob must resolve only to 14\.0\.2/);
});

test('dependency verifier rejects a missing plist parser', () => {
  assert.throws(() => verifyDependencyTree({ dependencies: {} }), /plist must be present/);
});

test('dependency verifier rejects vulnerable plist parser versions', () => {
  const tree = structuredClone(patchedTree);
  tree.dependencies.plist.version = '5.0.0';
  assert.throws(() => verifyDependencyTree(tree), /plist must resolve only to 5\\.0\\.1/);
});

test('dependency verifier rejects vulnerable minimatch versions', () => {
  const tree = structuredClone(patchedTree);
  tree.dependencies.expo.dependencies.glob.dependencies.minimatch.version = '11.0.11';
  assert.throws(() => verifyDependencyTree(tree), /minimatch must resolve only to 11\.0\.12/);
});

test('Android CI enforces the moderate audit threshold and inspects the resolved tree', () => {
  assert.match(nativeWorkflow, /npm audit --audit-level=moderate/);
  assert.match(nativeWorkflow, /verify-mobile-dependency-tree\.mjs/);
});

test('release-policy CI runs this dependency regression suite', () => {
  assert.match(releaseWorkflow, /verify-mobile-dependency-tree\.test\.mjs/);
});
