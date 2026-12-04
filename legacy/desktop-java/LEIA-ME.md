# SecureCheck

App que analisa arquivos, prints, vídeos, PDFs, links e mensagens com **inteligência artificial** para ajudar as pessoas a não caírem em golpes digitais. Feito em Java puro (Swing), sem bibliotecas externas, seguindo fielmente o protótipo do Penpot.

## Como rodar no IntelliJ

1. **File > Open…** e escolha a pasta `SecureCheck` (a que tem o `pom.xml`).
2. Se o IntelliJ perguntar, clique em **Trust Project** / **Load Maven Project**.
3. Confira se o projeto usa o **JDK 17 ou mais novo** (File > Project Structure > SDK).
4. Abra `src/main/java/br/com/securecheck/Main.java` e clique no ▶ verde ao lado do `main`
   (ou use a configuração de execução **SecureCheck**, que já vem pronta).

A janela abre no formato de celular e pode ser redimensionada: o app aumenta e diminui junto.

## Ligando a inteligência artificial (grátis)

O app funciona com o **Gemini** (Google, tem plano gratuito) ou com o **Claude** (Anthropic).

1. Entre em https://aistudio.google.com/apikey com uma conta Google e clique em **Create API key**.
2. No app: **Ajustes > Inteligência artificial**, cole a chave e clique em **Salvar e testar**.

Para o grupo inteiro usar a mesma chave sem digitar em cada computador, copie o arquivo
`securecheck.properties.exemplo` para `securecheck.properties` (na mesma pasta) e cole a chave nele.
Não publique esse arquivo no GitHub: a chave é pessoal.

Sem chave (ou sem internet) o app **continua funcionando**: a verificação usa a análise local
(assinatura dos arquivos, macros, JavaScript em PDF, links suspeitos…) e o quiz usa o banco de perguntas
do próprio app. Nesses casos a tela avisa que o resultado foi feito sem IA.

## O que o app faz

- **Home**: envie uma foto, print, vídeo, áudio, PDF ou qualquer arquivo (também dá para arrastar o arquivo
  para a janela), ou escreva/cole uma mensagem ou link. A IA responde:
  - **verde** – Seguro, **vermelho** – Perigoso, **amarelo** – Inconclusivo (a IA pede mais informações e
    você pode responder para ela reanalisar).
  - "Resultado simples" e "Resultado detalhado", com os sinais encontrados e o que fazer.
- **Estudos > Lições**: 10 materiais completos, com imagens e partes interativas (é golpe ou não?,
  mito ou verdade, perguntas rápidas, checklist e testador de senhas). Lições lidas ganham um ✓.
- **Estudos > Quiz**: 5 temas, 5/10/15 questões. A IA cria perguntas novas a cada quiz, explica cada
  alternativa e escreve um feedback personalizado no final. "Últimos quizzes" guarda tudo.
- **Histórico**: todas as verificações, com o resultado completo.
- **Ajustes**: Modo escuro, Modo Fácil (lições, quizzes e resultados em linguagem bem simples),
  Texto maior e Modo de alto contraste. Tudo muda na hora.

Os dados ficam salvos na pasta `.securecheck` dentro da pasta do usuário do computador.

## Organização do código

```
src/main/java/br/com/securecheck/
  Main.java            ponto de partida
  app/App.java         navegação entre telas, dados e IA
  ui/                  "motor" visual: tema, sombras, textos, botões, animações e a tela do celular
  screens/             uma classe para cada tela do protótipo
  ai/                  Gemini, Claude, análise local de arquivos, banco de perguntas
  data/                histórico, quizzes, ajustes, lições e leitor de JSON
src/main/resources/
  assets/              imagens e fonte (Inter Tight) tiradas do protótipo
  materiais/01..10.txt textos das lições (dá para editar sem mexer no código)
```

### Editando ou criando lições

Cada lição é um arquivo de texto em `src/main/resources/materiais/`. Linhas como `p:` (parágrafo),
`h:` (subtítulo), `img:` (imagem), `dica:`, `alerta:`, `sms:`, `site:`, `mito:`, `quiz:` e `check:`
viram blocos na tela. A parte depois de `== facil` é a versão do Modo Fácil. O formato completo está
explicado no começo de `data/Material.java`. Para uma lição nova, crie `11.txt`.
