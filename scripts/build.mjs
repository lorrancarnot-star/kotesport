// Copie les fichiers du site dans « public », le dossier publié par Cloudflare Pages.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
rmSync('public', { recursive: true, force: true });
mkdirSync('public');
for (const f of ['index.html', 'admin.html', 'style.css', 'app.js', 'admin.js', 'config.js']) cpSync(f, 'public/' + f);
writeFileSync('public/_headers', '/admin.html\n  X-Robots-Tag: noindex\n');
console.log('Site copié dans public/');
