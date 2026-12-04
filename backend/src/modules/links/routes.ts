import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { requireVisitor } from '../../middleware/visitor.js';
import { aiLimiter } from '../../middleware/security.js';
import { badRequest } from '../../lib/errors.js';
import { runAnalysis } from '../analysis/engine.js';
import { saveAnalysis } from '../analysis/repository.js';
import type { Evidence } from '../analysis/types.js';
import { analyzeLink, linkReportText } from './analyzer.js';

const router = Router();
router.use(requireVisitor);

router.post('/check', aiLimiter, async (req, res) => {
  const body = z
    .object({ url: z.string().trim().min(3, 'Informe um link.').max(2048, 'Link muito longo.'), networkChecks: z.boolean().default(true) })
    .parse(req.body);
  if (/\s/.test(body.url)) throw badRequest('Informe apenas um link, sem espaços.');
  let analyzed;
  try {
    analyzed = await analyzeLink(body.url, { network: body.networkChecks && env.LINK_NETWORK_CHECKS });
  } catch (e) {
    throw badRequest((e as Error).message.startsWith('Invalid URL') ? 'Link inválido.' : (e as Error).message);
  }
  const { report, local, floor } = analyzed;
  const evidence: Evidence[] = report.checks
    .filter((c) => c.status === 'bad' || c.status === 'warn')
    .map((c) => ({ source: c.label.includes('Safe Browsing') || c.label.includes('URLhaus') ? 'reputacao' : 'rede', detail: `${c.label}: ${c.detail}` }));
  const limitations = ['O conteúdo da página não foi aberto nem baixado (isolamento de segurança): a análise considera o endereço e as verificações de rede.'];
  if (!report.networkChecks) limitations.push('As verificações de rede (DNS, redirecionamentos, certificado, idade do domínio) não foram executadas.');
  if (report.reputation.every((r) => r.status !== 'clean' && r.status !== 'listed')) limitations.push('Nenhum serviço de reputação foi consultado com sucesso.');

  const result = await runAnalysis({
    contentType: 'link',
    text: report.normalized,
    attachments: [],
    local,
    context: linkReportText(report),
    easyMode: Boolean((req.user!.preferences as { easyMode?: boolean }).easyMode),
    extraEvidence: evidence,
    limitations,
    floor,
  });
  // o relatório completo das verificações de rede acompanha o resultado (exibido na tela e no PDF)
  result.link = report;
  const title = report.normalized.length > 150 ? report.normalized.slice(0, 149) + '…' : report.normalized;
  const saved = await saveAnalysis(req.user!.id, 'link', title, result, { host: report.host, finalHost: new URL(report.finalUrl).hostname });
  res.status(201).json(saved);
});

export default router;
