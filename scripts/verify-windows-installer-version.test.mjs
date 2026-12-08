import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { normalizeWindowsVersion, verifyWindowsInstallerVersion } from './verify-windows-installer-version.mjs';

describe('normalizeWindowsVersion', () => {
  it('normalizes the four-part Windows resource version', () => assert.equal(normalizeWindowsVersion(' 1.0.38.0 '), '1.0.38'));
  it('accepts a three-part version', () => assert.equal(normalizeWindowsVersion('1.0.38'), '1.0.38'));
  it('rejects malformed and non-string versions', () => {
    assert.equal(normalizeWindowsVersion('v1.0.38'), null);
    assert.equal(normalizeWindowsVersion('1.0.38.1'), null);
    assert.equal(normalizeWindowsVersion(38), null);
  });
});

describe('verifyWindowsInstallerVersion', () => {
  it('accepts matching product and file versions', () => {
    assert.deepEqual(verifyWindowsInstallerVersion({ ProductVersion: '1.0.38', FileVersion: '1.0.38.0' }, '1.0.38'),
      { expectedVersion: '1.0.38', productVersion: '1.0.38', fileVersion: '1.0.38' });
  });
  it('rejects stale product and file versions', () => {
    assert.throws(() => verifyWindowsInstallerVersion({ ProductVersion: '1.0.0', FileVersion: '1.0.38' }, '1.0.38'), /ProductVersion and FileVersion must both match/);
    assert.throws(() => verifyWindowsInstallerVersion({ ProductVersion: '1.0.38', FileVersion: '1.0.0' }, '1.0.38'), /ProductVersion and FileVersion must both match/);
  });
  it('rejects non-monotonic expected versions', () => {
    for (const version of ['0.1.38', '1.0.0', 'v1.0.38', '1.0.38.0', '']) {
      assert.throws(() => verifyWindowsInstallerVersion({ ProductVersion: version, FileVersion: version }, version), /monotonic 1\.0\.<run-number> format/);
    }
  });
  it('rejects missing or malformed metadata', () => {
    assert.throws(() => verifyWindowsInstallerVersion(null, '1.0.38'), /ProductVersion and FileVersion must both match/);
    assert.throws(() => verifyWindowsInstallerVersion({ ProductVersion: 'unknown', FileVersion: '1.0.38' }, '1.0.38'), /ProductVersion and FileVersion must both match/);
  });
});

describe('production Windows installer workflow version contract', () => {
  const workflow = readFileSync(new URL('../.github/workflows/production-installers.yml', import.meta.url), 'utf8');
  it('sets Tauri, npm and Cargo versions before building', () => {
    const versionStep = workflow.indexOf('name: Set monotonic Windows app version');
    const buildStep = workflow.indexOf('name: Build Windows NSIS installer');
    assert.ok(versionStep >= 0 && versionStep < buildStep);
    assert.ok(workflow.includes('BUILD_NUMBER: ' + '\${{ github.run_number }}'));
    assert.ok(workflow.includes('apps/desktop/src-tauri/tauri.conf.json'));
    assert.ok(workflow.includes('apps/desktop/package.json'));
    assert.ok(workflow.includes('Cargo.toml'));
  });
  it('checks installer filename and final signed executable metadata', () => {
    assert.ok(workflow.includes('$installer.Name -notmatch [regex]::Escape($expectedVersion)'));
    assert.ok(workflow.includes('EXPECTED_VERSION: 1.0.' + '\${{ github.run_number }}'));
    assert.ok(workflow.includes('ProductVersion = [string]$versionInfo.ProductVersion'));
    assert.ok(workflow.includes('FileVersion = [string]$versionInfo.FileVersion'));
    assert.ok(workflow.includes('node scripts/verify-windows-installer-version.mjs'));
  });
  it('verifies signed metadata before upload and retains it in the artifact', () => {
    const signing = workflow.indexOf('name: Verify and stage SignPath-signed Windows installer');
    const version = workflow.indexOf('name: Verify Windows installer version metadata');
    const metadata = workflow.indexOf('name: Record Windows build metadata and checksum');
    const artifact = workflow.indexOf('name: codeforge-windows-installer');
    assert.ok(signing >= 0 && version > signing && metadata > version && artifact > metadata);
    assert.ok(workflow.slice(artifact).includes('release/WINDOWS-VERSION-METADATA.json'));
  });
});
