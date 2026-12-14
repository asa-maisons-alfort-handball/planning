// Archive zip sans compression (les données sont petites) : suffisant pour la sauvegarde, sans bibliothèque.
const TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
export const crc32 = b => { let c = 0xffffffff; for (const x of b) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

// files : { 'chemin/nom': texte }. date : date inscrite sur les fichiers.
export function zip(files, date = new Date()) {
  const enc = new TextEncoder(), parts = [], central = [];
  const heure = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const jour = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const bloc = (size, champs) => { const b = new Uint8Array(size), v = new DataView(b.buffer); for (const [pos, val, n] of champs) n === 2 ? v.setUint16(pos, val, true) : v.setUint32(pos, val, true); return b; };
  let pos = 0;
  for (const [nom, texte] of Object.entries(files)) {
    const n = enc.encode(nom), d = enc.encode(texte), crc = crc32(d);
    // drapeau 0x800 : noms en UTF-8
    const commun = dec => [[dec, 20, 2], [dec + 2, 0x800, 2], [dec + 6, heure, 2], [dec + 8, jour, 2], [dec + 10, crc, 4], [dec + 14, d.length, 4], [dec + 18, d.length, 4], [dec + 22, n.length, 2]];
    parts.push(bloc(30, [[0, 0x04034b50, 4], ...commun(4)]), n, d);
    central.push(bloc(46, [[0, 0x02014b50, 4], [4, 20, 2], ...commun(6), [42, pos, 4]]), n);
    pos += 30 + n.length + d.length;
  }
  const taille = central.reduce((s, b) => s + b.length, 0), nb = central.length / 2;
  const fin = bloc(22, [[0, 0x06054b50, 4], [8, nb, 2], [10, nb, 2], [12, taille, 4], [16, pos, 4]]);
  const tout = [...parts, ...central, fin], out = new Uint8Array(pos + taille + 22);
  let o = 0; for (const b of tout) { out.set(b, o); o += b.length; }
  return out;
}
