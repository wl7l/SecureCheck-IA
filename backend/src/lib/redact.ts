/**
 * Mascara dados pessoais antes de salvar qualquer trecho no histórico
 * (minimização de dados — LGPD art. 6º, III).
 */
const RULES: [RegExp, string][] = [
  [/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[CPF]'],
  [/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g, '[CNPJ]'],
  [/\b(?:\d[ -]?){13,19}\b/g, '[CARTÃO]'],
  [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[E-MAIL]'],
  [/(?:\+?55\s?)?\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4}\b/g, '[TELEFONE]'],
  [/\b\d{6}\b/g, '[CÓDIGO]'],
];

export function redact(text: string): string {
  let out = text;
  for (const [re, rep] of RULES) out = out.replace(re, rep);
  return out;
}

/** Rótulo curto para o histórico: uma linha, mascarada e cortada. */
export function shortLabel(text: string, max = 120): string {
  const one = redact(text).replace(/\s+/g, ' ').trim();
  return one.length > max ? one.slice(0, max - 1) + '…' : one || '(sem texto)';
}

/** Remove caracteres de controle (exceto quebra de linha e tab) de textos recebidos. */
export function cleanText(text: string): string {
  // eslint-disable-next-line no-control-regex
  return text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').normalize('NFC');
}
