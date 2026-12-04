-- SecureCheck sem contas: cada navegador é um "visitante" anônimo, identificado só por um
-- cookie aleatório. Nenhum nome, e-mail ou senha é coletado.
-- A tabela continua se chamando "users" para preservar as chaves estrangeiras existentes.
DROP TABLE IF EXISTS password_resets;
DROP INDEX IF EXISTS users_email_lower_idx;
ALTER TABLE users
  DROP COLUMN IF EXISTS name,
  DROP COLUMN IF EXISTS email,
  DROP COLUMN IF EXISTS password_hash,
  DROP COLUMN IF EXISTS token_version,
  ADD COLUMN IF NOT EXISTS last_seen_at timestamptz NOT NULL DEFAULT now();
-- usado na limpeza automática de visitantes inativos
CREATE INDEX IF NOT EXISTS users_last_seen_idx ON users (last_seen_at);
