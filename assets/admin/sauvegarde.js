// Bouton « Sauvegarder » : télécharge les fichiers de data/ tels qu'ils sont sur GitHub à cet instant.
import { zip } from '../zip.js';
import { $, BRANCH, TODAY, gh, say } from './core.js';

$('#saveData').addEventListener('click', async () => {
  const b = $('#saveData'); b.disabled = true; say('Préparation de la sauvegarde…');
  try {
    const liste = (await gh('/contents/data?ref=' + BRANCH)).filter(f => f.type === 'file');
    const textes = await Promise.all(liste.map(f => gh('/contents/' + f.path + '?ref=' + BRANCH, { raw: true })));
    const archive = zip(Object.fromEntries(liste.map((f, i) => [f.path, textes[i]])));
    const url = URL.createObjectURL(new Blob([archive], { type: 'application/zip' }));
    const a = document.createElement('a'); a.href = url; a.download = `sauvegarde-planning-asa-${TODAY}.zip`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    say('');
  } catch (err) { say('Sauvegarde impossible : ' + (err.status ? err.message : 'pas de connexion avec GitHub.')); }
  b.disabled = false;
});
