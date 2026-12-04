/**
 * Sobe um PostgreSQL REAL (embedded-postgres) só para os testes, numa pasta temporária,
 * a menos que TEST_DATABASE_URL já aponte para um banco de testes.
 */
import EmbeddedPostgres from 'embedded-postgres';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { TestProject } from 'vitest/node';

let pg: EmbeddedPostgres | null = null;
let dir = '';

export async function setup(project: TestProject) {
  if (process.env.TEST_DATABASE_URL) {
    project.provide('databaseUrl', process.env.TEST_DATABASE_URL);
    return;
  }
  dir = mkdtempSync(path.join(os.tmpdir(), 'securecheck-pg-'));
  const port = 55000 + Math.floor(Math.random() * 5000);
  pg = new EmbeddedPostgres({ databaseDir: dir, user: 'securecheck', password: 'securecheck', port, persistent: true, initdbFlags: ['--encoding=UTF8', '--locale=C'], onLog: () => {} });
  await pg.initialise();
  await pg.start();
  await pg.createDatabase('securecheck_test');
  project.provide('databaseUrl', `postgres://securecheck:securecheck@127.0.0.1:${port}/securecheck_test`);
}

export async function teardown() {
  if (pg) await pg.stop().catch(() => {});
  // no Windows o diretório pode continuar travado por alguns instantes após o stop
  if (dir) {
    try {
      rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
    } catch {
      /* pasta temporária: o sistema limpa depois */
    }
  }
}

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}
