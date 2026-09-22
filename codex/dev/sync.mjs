import { mkdirSync, copyFileSync, cpSync } from 'node:fs';
import { resolve } from 'node:path';
const target = resolve('.local/plugin');
mkdirSync(target, { recursive: true });
copyFileSync('formatter.php', `${target}/formatter.php`);
for (const dir of ['assets', 'data', 'tests']) cpSync(dir, `${target}/${dir}`, { recursive: true });
console.log('Plugin files synced to .local/plugin');
