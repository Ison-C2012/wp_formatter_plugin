import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
mkdirSync('dist', { recursive: true });
const code = `from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
with ZipFile('dist/wordpress-formatter.zip', 'w', ZIP_DEFLATED) as z:
    for name in ['formatter.php', 'README.md', 'PLAN.md', 'dev/README.md', 'dev/VERIFICATION.md']:
        z.write(name, 'wordpress-formatter/' + name)
    for folder in ['assets', 'data']:
        for p in Path(folder).iterdir():
            z.write(p, 'wordpress-formatter/' + str(p))
`;
const result = spawnSync('python3', ['-c', code], { stdio: 'inherit' });
process.exitCode = result.status ?? 1;
