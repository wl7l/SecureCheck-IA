import { inject } from 'vitest';

// precisa acontecer ANTES de importar qualquer módulo da API (env.ts lê process.env na importação)
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = inject('databaseUrl');
process.env.JWT_SECRET = 'test-secret-with-at-least-thirty-two-characters!!';
process.env.CORS_ORIGINS = 'http://localhost:5173';
process.env.AI_PROVIDER = 'none';
process.env.OCR_ENABLED = 'false';
process.env.LINK_NETWORK_CHECKS = 'false';
process.env.AI_HOURLY_LIMIT = '1000';
delete process.env.ANTHROPIC_API_KEY;
delete process.env.GEMINI_API_KEY;
delete process.env.GOOGLE_SAFE_BROWSING_API_KEY;
delete process.env.URLHAUS_AUTH_KEY;
process.env.AI_HOURLY_LIMIT_PER_IP = '100000';
process.env.NEW_VISITOR_HOURLY_LIMIT = '100000';
