# Relatório técnico

Anotações sobre como o SecureCheck web foi montado, as decisões que tomei e como cuidei da segurança.

## De onde veio

A primeira versão foi um app desktop em Java Swing: analisava textos e arquivos com Gemini ou Claude, tinha lições, um banco de 40 questões e histórico local. Funcionava, mas a chave da IA ficava no próprio programa, não tinha banco de dados e não dava para publicar na internet.

Por isso refiz como aplicação web, aproveitando o que já existia:

- as regras de inspeção de arquivos e as heurísticas de golpe foram passadas para TypeScript (`backend/src/modules/analysis`);
- as 10 lições viraram 12, cada uma com uma versão simplificada;
- o banco de questões passou a ter 5 alternativas por pergunta;
- as ilustrações, o logo do olho, as cores e a fonte (Inter Tight) vieram do protótipo.

O código Java ficou guardado em `legacy/desktop-java`.

## Arquitetura

```
Navegador -> Netlify (React) -> /api -> API Express -> PostgreSQL
                                           |-> Claude / Gemini
                                           |-> DNS, RDAP, TLS, Safe Browsing, URLhaus
                                           |-> feeds RSS de notícias (cache de 1 h)
```

- O site e a API ficam no mesmo domínio (o Netlify encaminha `/api`), então o cookie funciona sem configurar CORS.
- **Sem contas.** Decidi tirar cadastro e login: na primeira ação que salva algo, a API cria um visitante com um ID aleatório e guarda num cookie assinado. Visitantes sem uso por 180 dias são apagados junto com o histórico.
- Cada módulo do backend (`modules/*`) tem suas rotas, validação com Zod e regras. As migrations SQL rodam quando a API inicia.
- A análise segue esta ordem: extrai o texto (PDF, DOCX ou OCR), faz a inspeção técnica, consulta a IA, junta as duas notas, mascara dados pessoais e salva só o relatório, não o conteúdo enviado.
- Faixas de risco: Seguro de 0 a 29, Suspeito de 30 a 64, Alto risco de 65 a 100. Com IA, a nota é 75% da IA e 25% da inspeção. Alguns sinais fortes (link em lista de malware, tentativa de enganar a IA) impõem uma nota mínima que a IA não consegue baixar.

## O que foi testado

- Backend: 55 testes, entre unitários (heurísticas, pontuação, SSRF, mascaramento) e de integração com PostgreSQL real.
- Frontend: 9 testes com Vitest e Testing Library.
- Gemini, Safe Browsing e URLhaus testados com chaves reais em dezembro de 2026. O Claude só foi testado com um provedor simulado.
- Interface testada no navegador, inclusive no tamanho de celular, com tema escuro, alto contraste e navegação por teclado.

Alguns problemas apareceram nos testes e foram corrigidos: mensagens comuns marcadas como suspeitas, golpe de clonagem de WhatsApp com nota baixa demais, layout quebrando no celular e o URLhaus consultando só o destino final do link, e não o link original.

## Segurança

| Risco | O que foi feito |
|---|---|
| SQL injection | Todas as consultas são parametrizadas. |
| XSS | O React escapa o conteúdo, o Markdown do assistente é renderizado sem HTML e há CSP no site e na API. |
| CSRF | Cabeçalho obrigatório, verificação de `Origin` e cookie `SameSite=Lax`. |
| Cookie do visitante | JWT assinado, `httpOnly` e `Secure` em produção. Cookie adulterado é ignorado. |
| Abuso e custo da IA | Limites por IP e por visitante. Apagar o cookie não zera o limite. |
| Upload malicioso | Arquivos ficam só na memória, com limite de tamanho e verificação do tipo real pelos bytes. Nada é executado nem salvo em disco. |
| SSRF no verificador de links | IPs internos bloqueados, só portas 80/443, só requisições HEAD e no máximo 5 redirecionamentos. |
| Prompt injection | O conteúdo analisado vai delimitado para a IA e é tratado como dado, não como instrução. |
| Dados pessoais | CPF, cartão, telefone, e-mail e códigos são mascarados antes de salvar. Dá para exportar e apagar tudo (LGPD). |
| CSV injection | Células que começam com `= + - @` são neutralizadas. |
| Segredos | Chaves só em variáveis de ambiente do backend. O `.env` está no `.gitignore`. |

## Próximos passos

1. Publicar o backend no Render e o site no Netlify.
2. Testar o Claude com uma chave real.
3. Colocar as análises demoradas numa fila e adicionar testes de ponta a ponta no CI.
