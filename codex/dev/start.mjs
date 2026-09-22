import './sync.mjs';
import { mkdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';
mkdirSync('.local/wordpress', { recursive: true });
const child = spawn(process.execPath, [
  '--require', resolve('dev/loopback.cjs'), 'node_modules/@wp-playground/cli/cli.js', 'server', '--port=9400', '--php=8.3', '--wp=7.1.1', '--workers=6',
  '--wordpress-install-mode=' + (existsSync('.local/wordpress/wp-load.php') ? 'install-from-existing-files-if-needed' : 'download-and-install'),
  '--mount-before-install=' + resolve('.local/wordpress') + ':/wordpress',
  '--mount=' + resolve('.local/plugin') + ':/wordpress/wp-content/plugins/wordpress-formatter',
  '--blueprint=' + resolve('dev/blueprint.json'), '--login', '--define-bool=WP_DEBUG', 'true'
], { stdio: 'inherit' });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
child.on('exit', code => process.exit(code ?? 0));
