import test from 'node:test';
import assert from 'node:assert/strict';
import { zip, crc32 } from '../assets/zip.js';

test('crc32 : valeur de référence', () => assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926));

test('zip : chaque fichier est relu à l\'identique depuis le répertoire central', () => {
  const files = { 'data/a.json': '{"é":1}\n', 'data/b.json': '[]\n' };
  const z = Buffer.from(zip(files));
  const fin = z.length - 22;
  assert.equal(z.readUInt32LE(fin), 0x06054b50);
  assert.equal(z.readUInt16LE(fin + 10), 2);
  let c = z.readUInt32LE(fin + 16);
  for (const [nom, texte] of Object.entries(files)) {
    const n = z.readUInt16LE(c + 28), taille = z.readUInt32LE(c + 24), l = z.readUInt32LE(c + 42);
    assert.equal(z.toString('utf8', c + 46, c + 46 + n), nom);
    const d = l + 30 + z.readUInt16LE(l + 26);
    assert.equal(z.toString('utf8', d, d + taille), texte);
    assert.equal(z.readUInt32LE(c + 16), crc32(z.subarray(d, d + taille)));
    c += 46 + n;
  }
});
