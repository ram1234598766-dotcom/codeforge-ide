import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { normalizeWindowsVersion, verifyWindowsInstallerVersion } from './verify-windows-installer-version.mjs';

describe('normalizeWindowsVersion', () => {
  it('normalizes the four-part Windows resource version', () => {
    assert.equal(normalizeWindowsVersion(' 1.0.38.0 '), '1.0.38');
  });

  it('accepts a three-part version without rewriting it', () => {
    assert.equal(normalizeWindowsVersion('1.0.38'), '1.0.38');
  });

  it('rejects malformed and non-string versions', () => {
    assert.equal(normalizeWindowsVersion('v1.0.38'), null);
    assert.equal(normalizeWindowsVersion('1.0.38.1'), null);
    assert.equal(normalizeWindowsVersion(38), null);
  });
});

describe('verifyWindowsInstallerVersion', () => {
  it('accepts matching product and file versions for the workflow run', () => {
    assert.deepEqual(
      verifyWindowsInstallerVersion({ ProductVersion: '1.0.38', FileVersion: '1.0.38.0' }, '1.0.38'),
      { expectedVersion: '1.0.38', productVersion: '1.0.38', fileVersion: '1.0.38' },
    );
  });

  it('rejects a stale ProductVersion', () => {
    assert.throws(
      () => verifyWindowsInstallerVersion({ ProductVersion: '1.0.0', FileVersion: '1.0.38' }, '1.0.38'),
      /ProductVersion and FileVersion must both match/,
    );
  });

  it('rejects a stale FileVersion', () => {
    assert.throws(
      () => verifyWindowsInstallerVersion({ ProductVersion: '1.0.38', FileVersion: '1.0.0' }, '1.0.38'),
      /ProductVersion and FileVersion must both match/,
    );
  });

  it('rejects non-monotonic expected versions', () => {
    for (const version of ['0.1.38', '1.0.0', 'v1.0.38', '1.0.38.0', '']) {
      assert.throws(
        () => verifyWindowsInstallerVersion({ ProductVersion: version, FileVersion: version }, version),
        /monotonic 1\.0\.<run-number> format/,
      );
    }
  });

  it('rejects missing or malformed installer metadata', () => {
    assert.throws(
      () => verifyWindowsInstallerVersion(null, '1.0.38'),
      /ProductVersion and FileVersion must both match/,
    );
    assert.throws(
      () => verifyWindowsInstallerVersion({ ProductVersion: 'unknown', FileVersion: '1.0.38' }, '1.0.38'),
      /ProductVersion and FileVersion must both match/,
    );
  });
});
