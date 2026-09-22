import { readFileSync } from 'node:fs';
import { loadNodeRuntime, bindUserSpace } from '@php-wasm/node';
import { PHP } from '@php-wasm/universal';
const php = new PHP(await loadNodeRuntime('8.3', { emscriptenOptions: { processId: 1, bindUserSpace: context => bindUserSpace({ fileLockManager: undefined }, context) } }));
php.writeFile('/formatter.php', readFileSync('formatter.php'));
const result = await php.run({ code: "<?php token_get_all(file_get_contents('/formatter.php'), TOKEN_PARSE); echo 'PHP ' . PHP_VERSION . ': syntax OK';" });
console.log(result.text);
if (result.exitCode !== 0) process.exitCode = 1;
php.exit();
