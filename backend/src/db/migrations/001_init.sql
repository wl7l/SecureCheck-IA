-- SecureCheck: esquema inicial
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          varchar(80)  NOT NULL,
  email         varchar(254) NOT NULL,
  password_hash text         NOT NULL,
  -- incrementado ao trocar a senha: invalida as sessões abertas
  token_version integer      NOT NULL DEFAULT 0,
  preferences   jsonb        NOT NULL DEFAULT '{}'::jsonb,
  created_at    timestamptz  NOT NULL DEFAULT now(),
  updated_at    timestamptz  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_lower_idx ON users (lower(email));

CREATE TABLE password_resets (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash char(64)    NOT NULL UNIQUE,  -- SHA-256 do token; o token em si nunca é salvo
  expires_at timestamptz NOT NULL,
  used_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX password_resets_user_idx ON password_resets (user_id);

-- Análises: guardamos o RESULTADO e metadados, nunca o arquivo nem o texto completo.
CREATE TABLE analyses (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content_type varchar(10) NOT NULL CHECK (content_type IN ('text', 'file', 'image', 'link')),
  verdict      varchar(12) NOT NULL CHECK (verdict IN ('safe', 'suspicious', 'high_risk')),
  risk_score   smallint    NOT NULL CHECK (risk_score BETWEEN 0 AND 100),
  title        varchar(160) NOT NULL,          -- rótulo curto e mascarado (sem CPF, e-mail, telefone...)
  summary      text        NOT NULL,
  engine       varchar(60) NOT NULL,
  result       jsonb       NOT NULL,           -- explicação, sinais, recomendações, evidências
  input_meta   jsonb       NOT NULL DEFAULT '{}'::jsonb, -- nome/tamanho/tipo/hash do arquivo, host do link...
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX analyses_user_created_idx ON analyses (user_id, created_at DESC);
CREATE INDEX analyses_created_idx ON analyses (created_at DESC);

CREATE TABLE lesson_progress (
  user_id      uuid        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id    varchar(40) NOT NULL,
  completed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, lesson_id)
);

-- Quiz: as respostas corretas ficam só no servidor até a correção.
CREATE TABLE quiz_attempts (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category     varchar(40) NOT NULL,
  difficulty   varchar(10) NOT NULL CHECK (difficulty IN ('facil', 'medio', 'dificil')),
  source       varchar(60) NOT NULL,            -- motor de IA usado ou 'banco local'
  questions    jsonb       NOT NULL,
  answers      jsonb,
  total        smallint    NOT NULL,
  correct      smallint,
  status       varchar(12) NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'finished')),
  feedback     jsonb,
  created_at   timestamptz NOT NULL DEFAULT now(),
  finished_at  timestamptz
);
CREATE INDEX quiz_attempts_user_idx ON quiz_attempts (user_id, created_at DESC);
