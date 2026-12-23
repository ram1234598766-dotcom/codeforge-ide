import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const packageJson = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
);
const lockfile = JSON.parse(
  readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'),
);

describe('web sanitizer dependency security floor', () => {
  it('requires the patched DOMPurify release in package overrides', () => {
    expect(packageJson.overrides?.dompurify).toBe('^3.5.2');
  });

  it('locks Monaco’s DOMPurify peer to the patched release with registry integrity', () => {
    const entry = lockfile.packages?.['node_modules/dompurify'];
    expect(entry?.version).toBe('3.5.2');
    expect(entry?.resolved).toBe('https://registry.npmjs.org/dompurify/-/dompurify-3.5.2.tgz');
    expect(entry?.integrity).toMatch(/^sha512-RvrJuC66vrhoj\+qX7KJCM8b4831WYkav0NakRZhnAT283CIBYTfl87wAkqO6r9OPKJDoaNcMexNQRIDW94azOg==);
  });
});
