import { migrate } from './migrate.js';
import { pool } from './pool.js';

migrate(console.log)
  .then(() => console.log('Banco atualizado.'))
  .catch((e) => {
    console.error('Falha na migration:', e.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
