// Falha o build se o JavaScript carregado na abertura passar do orçamento da arquitetura.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const LIMIT_KB = 220;
const html = readFileSync('dist/index.html', 'utf8');
const files = [...html.matchAll(/(?:src|href)="\/Baby-Care\/([^"]+\.js)"/g)].map((m) => m[1]);
if (files.length === 0) throw new Error('Nenhum script encontrado em dist/index.html');

const kb = files.reduce((sum, f) => sum + gzipSync(readFileSync(`dist/${f}`)).length, 0) / 1024;
console.log(`JS inicial: ${kb.toFixed(1)} KB gzip (limite ${LIMIT_KB} KB)`);
if (kb > LIMIT_KB) process.exit(1);
