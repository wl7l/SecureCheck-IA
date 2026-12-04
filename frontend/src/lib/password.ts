/** Estimativa simples da força de uma senha (só no navegador, nada é enviado). */
export function passwordStrength(p: string) {
  let s = 0;
  if (p.length >= 8) s++;
  if (p.length >= 12) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
  if (/\d/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p)) s++;
  const label = ['Muito fraca', 'Fraca', 'Razoável', 'Boa', 'Forte', 'Muito forte'][s];
  return { score: s, label, tone: (s <= 1 ? 'danger' : s <= 3 ? 'warn' : 'safe') as 'danger' | 'warn' | 'safe' };
}
