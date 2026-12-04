import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Lock } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { Card } from '@/components/ui/primitives';

function S({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-bold">{title}</h2>
      <div className="flex flex-col gap-2 text-[0.95rem] leading-relaxed">{children}</div>
    </section>
  );
}

export default function Privacy() {
  return (
    <>
      <PageHeader title="Política de privacidade" icon={<Lock className="size-6" />} description="Como o SecureCheck trata os seus dados, em linguagem direta. Última atualização: 04/12/2026." />
      <Card className="flex flex-col gap-6 p-6">
        <S title="1. O que guardamos">
          <ul className="list-disc pl-6">
            <li>
              <strong>Sem conta e sem dados de identificação:</strong> o SecureCheck não pede nome, e-mail, telefone nem senha. Na primeira análise, o servidor cria um identificador aleatório que só liga o histórico a este navegador.
            </li>
            <li>
              <strong>Histórico de análises:</strong> título curto, classificação, risco estimado e o relatório gerado. Antes de salvar, CPF, CNPJ, cartões, telefones, e-mails e códigos numéricos são mascarados.
            </li>
            <li>
              <strong>Estudos:</strong> materiais concluídos e resultados dos quizzes.
            </li>
            <li>
              <strong>Preferências de acessibilidade.</strong>
            </li>
          </ul>
        </S>
        <S title="2. O que NÃO guardamos">
          <p>Os arquivos, imagens e textos completos enviados para análise são processados apenas em memória e descartados ao final. Nenhum arquivo é executado. As páginas dos links verificados não são abertas nem baixadas.</p>
        </S>
        <S title="3. Com quem o conteúdo é compartilhado">
          <ul className="list-disc pl-6">
            <li>
              <strong>Provedor de inteligência artificial</strong> (Anthropic ou Google, conforme a configuração do servidor): recebe o conteúdo a analisar e as mensagens do assistente, apenas para gerar a resposta.
            </li>
            <li>
              <strong>Serviços de verificação de links:</strong> o endereço verificado pode ser consultado em DNS, RDAP (dados públicos de registro de domínio), Google Safe Browsing e URLhaus, quando configurados.
            </li>
            <li>Não vendemos dados nem usamos seu conteúdo para publicidade.</li>
          </ul>
        </S>
        <S title="4. Cookies e armazenamento no navegador">
          <p>
            Usamos um único cookie, essencial, que guarda o identificador aleatório deste navegador (seguro, inacessível a scripts, válido por até 1 ano). Ele é criado só quando você usa um recurso que guarda dados (análise, quiz, progresso ou preferências). Suas preferências de acessibilidade ficam também no armazenamento local do navegador e a conversa com o assistente fica só na aba aberta. Não usamos cookies de rastreamento.
          </p>
        </S>
        <S title="5. Seus direitos (LGPD)">
          <p>
            Você pode, a qualquer momento: apagar análises individuais ou todo o histórico; baixar uma cópia de todos os dados guardados e apagar tudo em{' '}
            <Link to="/configuracoes" className="text-primary underline">configurações</Link>. Limpar os cookies do navegador também desfaz o vínculo com o histórico.
          </p>
        </S>
        <S title="6. Segurança">
          <p>Conexões criptografadas, cookie assinado e inacessível a scripts, limites de uso por endereço, proteção contra ataques comuns (XSS, CSRF, injeção de SQL) e chaves de API guardadas apenas no servidor.</p>
        </S>
        <S title="7. Retenção">
          <p>Os dados ficam guardados até que você os apague. Se este navegador ficar 180 dias sem usar o SecureCheck, tudo é apagado automaticamente.</p>
        </S>
        <p className="text-sm text-muted">Quem hospeda e opera uma instância do SecureCheck é o controlador dos dados e deve informar aqui um canal de contato para assuntos de privacidade.</p>
      </Card>
    </>
  );
}
