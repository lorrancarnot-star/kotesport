// Copie les fichiers du site dans « public », le dossier publié par Netlify.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
rmSync('public', { recursive: true, force: true });
mkdirSync('public');
for (const f of ['index.html', 'admin.html', 'style.css', 'app.js', 'admin.js', 'config.js']) cpSync(f, 'public/' + f);
console.log('Site copié dans public/');
