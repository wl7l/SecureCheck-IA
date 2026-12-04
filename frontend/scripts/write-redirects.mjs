/**
 * Gera dist/_redirects para o Netlify no momento do build:
 *  - /api/*  → backend (proxy, mantém mesma origem e o cookie de sessão)
 *  - /*      → index.html (rotas do React)
 * O endereço do backend vem da variável de ambiente API_ORIGIN, configurada no painel do Netlify.
 */
import { writeFileSync } from 'node:fs';

const origin = (process.env.API_ORIGIN ?? '').trim().replace(/\/$/, '');
const lines = [];
if (origin) {
  if (!/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(origin)) {
    console.error(`API_ORIGIN inválida: "${origin}". Use algo como https://securecheck-api.onrender.com`);
    process.exit(1);
  }
  lines.push(`/api/*  ${origin}/api/:splat  200!`);
} else {
  console.warn('[aviso] API_ORIGIN não definida: o site será publicado sem backend (login e análises não funcionarão).');
}
lines.push('/*  /index.html  200');
writeFileSync('dist/_redirects', lines.join('\n') + '\n');
console.log('dist/_redirects:\n' + lines.join('\n'));
