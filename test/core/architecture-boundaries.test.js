import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const coreRoot = fileURLToPath(new URL('../../src/core/', import.meta.url));

function listJavaScriptFiles(directory) {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...listJavaScriptFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      files.push(fullPath);
    }
  }
  return files;
}

test('Echelon Core imports only Node builtins and files inside src/core', () => {
  for (const file of listJavaScriptFiles(coreRoot)) {
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)) {
      const specifier = match[1];
      if (specifier.startsWith('node:')) continue;
      assert.ok(
        specifier.startsWith('.'),
        `Core file ${path.relative(coreRoot, file)} imports external module ${specifier}`,
      );
      const resolved = path.resolve(path.dirname(file), specifier);
      const relative = path.relative(coreRoot, resolved);
      assert.ok(
        relative.length > 0 && !relative.startsWith('..') && !path.isAbsolute(relative),
        `Core file ${path.relative(coreRoot, file)} imports outside src/core: ${specifier}`,
      );
    }
  }
});
