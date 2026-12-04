import { Link } from 'react-router';
import { Bot, Code2, FileSearch, Info, Link2, ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { AppIcon } from '@/components/Logo';
import { Alert, Card, CardContent, CardHeader, CardTitle } from '@/components/ui/primitives';
import { VerdictBadge } from '@/components/ResultView';

export default function About() {
  return (
    <>
      <PageHeader title="Sobre o SecureCheck" icon={<Info className="size-6" />} />
      <div className="flex flex-col gap-4">
        <Card className="flex flex-col items-center gap-4 p-6 text-center sm:flex-row sm:text-left">
          <AppIcon className="size-20 shrink-0" />
          <div>
            <h2 className="text-xl font-extrabold">Segurança digital acessível para todas as pessoas</h2>
            <p className="mt-2 text-muted">
              O SecureCheck nasceu como um aplicativo de estudo sobre golpes digitais e evoluiu para uma plataforma web que une análise com inteligência artificial, verificação técnica de links e arquivos, materiais didáticos e quizzes — sempre com linguagem simples e foco em acessibilidade.
            </p>
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Como a análise funciona</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <div className="flex gap-3">
              <FileSearch className="size-6 shrink-0 text-primary" aria-hidden />
              <p className="text-sm">
                <strong>Inspeção técnica:</strong> procura padrões de golpe (urgência, pedido de código, Pix, prêmios), examina a estrutura real dos arquivos e extrai texto de PDF, DOCX e imagens (OCR). Nada é executado.
              </p>
            </div>
            <div className="flex gap-3">
              <Link2 className="size-6 shrink-0 text-primary" aria-hidden />
              <p className="text-sm">
                <strong>Verificação de links:</strong> domínio, encurtadores, redirecionamentos, certificado, idade do domínio e serviços de reputação, sem abrir a página.
              </p>
            </div>
            <div className="flex gap-3">
              <Bot className="size-6 shrink-0 text-primary" aria-hidden />
              <p className="text-sm">
                <strong>Inteligência artificial:</strong> quando configurada, avalia o contexto e explica o risco. O conteúdo enviado é tratado como dado não confiável, com proteção contra instruções escondidas (prompt injection).
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>O que significam as classificações</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <p className="flex flex-wrap items-center gap-2">
              <VerdictBadge verdict="safe" /> risco estimado de 0 a 29%: nenhum indício relevante encontrado.
            </p>
            <p className="flex flex-wrap items-center gap-2">
              <VerdictBadge verdict="suspicious" /> de 30 a 64%: há sinais que pedem cuidado e confirmação por canal oficial.
            </p>
            <p className="flex flex-wrap items-center gap-2">
              <VerdictBadge verdict="high_risk" /> de 65 a 100%: fortes indícios de golpe ou ameaça.
            </p>
            <p className="text-muted">O percentual é uma estimativa construída a partir dos sinais encontrados, não uma probabilidade estatística.</p>
          </CardContent>
        </Card>

        <Alert tone="warn" title="Limites importantes">
          Nenhuma ferramenta consegue garantir que um conteúdo é 100% seguro. Golpes mudam todos os dias. Use o SecureCheck como apoio e, na dúvida, confirme sempre pelos canais oficiais da empresa ou do banco.
        </Alert>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Code2 className="size-5 text-primary" aria-hidden /> Projeto aberto
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm">
            <p>
              Código-fonte no GitHub:{' '}
              <a href="https://github.com/wl7l/SecureCheck-IA" target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline">
                github.com/wl7l/SecureCheck-IA
              </a>
              . Tecnologias: React, TypeScript, Tailwind CSS, Node.js, Express e PostgreSQL.
            </p>
            <p className="mt-2 flex items-center gap-1.5">
              <ShieldCheck className="size-4 text-safe" aria-hidden /> Veja também a <Link to="/privacidade" className="text-primary underline">política de privacidade</Link>.
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
