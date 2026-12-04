package br.com.securecheck.ai;

import br.com.securecheck.data.Question;
import br.com.securecheck.data.QuizRecord;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Random;

/**
 * Banco de perguntas que já vem no app. É usado quando a IA não está
 * configurada ou sem internet — assim o quiz sempre funciona.
 * (Com a IA ligada, as perguntas são sempre novas.)
 *
 * Formato de cada linha: tema | enunciado | A;B;C;D | índice da certa | explicação | assunto
 */
public final class QuizBank {

    private QuizBank() { }

    private static final String DATA = String.join("\n",
            // ---------------------------------------------------------------- Geral
            "Geral|Um funcionário recebe um e-mail que parece do suporte de TI dizendo que a senha expirou e que ele deve clicar num link para recadastrá-la imediatamente. A página aberta é idêntica à da empresa e pede a senha antiga e a nova. Esse tipo de ataque é conhecido como:|Phishing;Ransomware;DDoS;Spyware|0|Phishing é quando o golpista se passa por alguém confiável (banco, empresa, suporte) para enganar você e roubar senhas ou dados, geralmente com um link para uma página falsa.|phishing",
            "Geral|Ao abrir um anexo chamado \"nota_fiscal.pdf.exe\", todos os arquivos do computador ficam com nomes estranhos e aparece um aviso pedindo pagamento em criptomoeda para devolvê-los. Isso é um ataque de:|Ransomware;Phishing;Adware;Spam|0|Ransomware é um vírus que \"sequestra\" seus arquivos (criptografa) e cobra um resgate. Por isso é tão importante ter backup e desconfiar de extensões duplas como .pdf.exe.|ransomware",
            "Geral|Você está num café e encontra duas redes Wi-Fi abertas: \"Cafe_Gratis\" e \"Cafe_Clientes\". Qual é a atitude mais segura para acessar o banco pelo celular?|Usar os dados móveis;Usar a rede mais rápida;Usar qualquer uma;Desligar o antivírus|0|Redes Wi-Fi abertas podem ser falsas ou monitoradas. Para coisas importantes, como banco, prefira os dados móveis (4G/5G).|Wi-Fi público",
            "Geral|O celular avisa que há uma atualização do sistema disponível. Qual é o principal motivo para instalá-la logo?|Corrigir falhas de segurança;Mudar o papel de parede;Liberar espaço;Deixar a bateria igual|0|Atualizações corrigem brechas que criminosos já conhecem. Adiar a atualização deixa a porta aberta por mais tempo.|atualizações",
            "Geral|Uma pessoa recebe uma ligação de alguém dizendo ser do banco. A voz conhece o nome dela e pede para instalar um app de \"proteção\" que permite ver a tela do celular. Isso é:|Golpe do falso suporte;Atendimento normal;Atualização do banco;Pesquisa de satisfação|0|Bancos nunca pedem para instalar apps de acesso remoto. Esse é o golpe do falso funcionário/suporte: com o app, o golpista controla o celular.|falso suporte",
            "Geral|Num estacionamento, um adesivo com QR Code promete \"pagamento rápido\". Ao ler, abre um site pedindo os dados do cartão. O mais seguro é:|Pagar no caixa oficial;Pagar pelo QR Code;Mandar foto do cartão;Ignorar a placa oficial|0|QR Codes falsos podem ser colados por cima dos verdadeiros. Prefira pagar no caixa ou no app oficial do estabelecimento.|QR Code falso",
            "Geral|Você recebe um vídeo do seu chefe pedindo uma transferência urgente, mas a voz e o rosto parecem um pouco \"estranhos\". O que pode ser?|Deepfake;Vídeo comprimido;Problema na câmera;Filtro de beleza|0|Deepfake é um vídeo ou áudio falso criado com inteligência artificial imitando uma pessoa. Sempre confirme pedidos de dinheiro por outro canal.|deepfake",
            "Geral|Qual destas práticas ajuda a recuperar seus arquivos se o computador for atacado por um vírus?|Fazer backup;Usar senha curta;Desligar o Wi-Fi;Apagar o histórico|0|Backup é uma cópia dos seus arquivos guardada em outro lugar (nuvem ou HD externo). Se algo der errado, você recupera tudo.|backup",
            // ---------------------------------------------------------------- WhatsApp e Pix
            "Golpes no WhatsApp e Pix|Um número desconhecido, com a foto de um parente, manda: \"Oi, mudei de número. Pode me fazer um Pix de R$ 200? Te devolvo amanhã\". Isso é uma tática comum de:|Roubo de identidade;Ransomware;DDoS;Port scanning|0|É o golpe do falso parente: o criminoso usa a foto e o nome de alguém próximo. Ligue para o número antigo da pessoa antes de fazer qualquer Pix.|falso parente",
            "Golpes no WhatsApp e Pix|Alguém diz que é da loja onde você comprou e pede: \"Me passa o código de 6 números que chegou por SMS para confirmar sua compra\". Esse código serve para:|Clonar seu WhatsApp;Confirmar a entrega;Dar desconto;Rastrear o pedido|0|O código de 6 dígitos ativa o WhatsApp em outro celular. Quem tem esse código toma sua conta. Nunca passe esse código para ninguém.|clonagem de WhatsApp",
            "Golpes no WhatsApp e Pix|Qual recurso do WhatsApp ajuda a impedir que alguém registre sua conta em outro celular?|Verificação em duas etapas;Modo escuro;Mensagens fixadas;Status|0|A verificação em duas etapas cria um PIN de 6 números que é pedido quando alguém tenta ativar seu WhatsApp. Ative em Configurações > Conta.|verificação em duas etapas",
            "Golpes no WhatsApp e Pix|Um comprador manda um print de comprovante de Pix, mas o dinheiro não aparece na sua conta. O certo é:|Conferir no app do banco;Entregar o produto;Confiar no print;Pedir outro print|0|Prints de comprovante podem ser editados. Só considere pago quando o valor aparecer no extrato do seu banco.|comprovante falso",
            "Golpes no WhatsApp e Pix|Você recebe um Pix de R$ 500 de um desconhecido e logo ele liga dizendo que foi engano, pedindo que devolva para outra chave. O mais seguro é:|Devolver pelo próprio app;Mandar para a outra chave;Ignorar o banco;Pagar uma taxa|0|No golpe do \"Pix por engano\", o valor recebido pode ser estornado depois. Use a função de devolução do próprio app do banco, nunca outra chave.|Pix por engano",
            "Golpes no WhatsApp e Pix|Num grupo de família circula: \"Ganhe 3 meses de internet grátis, clique e compartilhe com 10 amigos!\". Isso provavelmente é:|Golpe para roubar dados;Promoção oficial;Aviso do governo;Corrente segura|0|Promessas de prêmio que pedem para clicar e compartilhar costumam levar a sites que roubam dados ou instalam vírus.|links em grupos",
            "Golpes no WhatsApp e Pix|Uma \"empresa\" oferece trabalho por WhatsApp: ganhar R$ 300 por dia curtindo vídeos, mas antes é preciso fazer um Pix para \"liberar a tarefa\". Isso é:|Golpe do falso emprego;Vaga legítima;Estágio remunerado;Programa do governo|0|Nenhum emprego de verdade pede dinheiro para você começar a trabalhar. Esse é o golpe da tarefa/falso emprego.|falso emprego",
            "Golpes no WhatsApp e Pix|Para diminuir o prejuízo caso o celular seja roubado, uma boa medida no app do banco é:|Reduzir o limite do Pix;Salvar a senha no bloco;Desativar a biometria;Deixar o app aberto|0|Diminuir o limite do Pix (principalmente à noite) faz com que, mesmo num roubo, o criminoso consiga levar bem menos dinheiro.|limite do Pix",
            // ---------------------------------------------------------------- Senhas
            "Senhas e contas|Qual destas senhas é a mais forte?|Cachorro!Azul7Janela;123456;maria1990;senha|0|Senhas longas, com palavras misturadas, números e símbolos são muito mais difíceis de descobrir do que datas e sequências.|senha forte",
            "Senhas e contas|Uma pessoa usa a mesma senha no e-mail, no banco e nas redes sociais. Um desses sites sofre vazamento. Qual é o risco?|Todas as contas;Só o site vazado;Nenhum risco;Só o e-mail|0|Com a senha vazada, criminosos testam a mesma senha em outros sites. Por isso cada conta deve ter uma senha diferente.|reutilização de senhas",
            "Senhas e contas|O que é verificação em duas etapas (2FA)?|Senha + um código extra;Duas senhas iguais;Trocar a senha 2 vezes;Login com 2 e-mails|0|Na verificação em duas etapas, além da senha você confirma com um código (app, SMS) ou biometria. Mesmo que roubem sua senha, não entram.|2FA",
            "Senhas e contas|Para não precisar decorar dezenas de senhas diferentes, a ferramenta recomendada é:|Gerenciador de senhas;Caderno na mesa;Mesma senha em tudo;Bloco de notas do celular|0|Um gerenciador de senhas guarda todas com criptografia; você só lembra uma senha principal forte.|gerenciador de senhas",
            "Senhas e contas|Você recebe um alerta de \"login em novo dispositivo\" que não foi você. O primeiro passo é:|Trocar a senha;Ignorar o aviso;Responder o e-mail;Apagar o app|0|Troque a senha imediatamente, encerre as sessões abertas e ative a verificação em duas etapas.|conta invadida",
            "Senhas e contas|Qual é a forma mais segura de bloquear a tela do celular?|Senha ou biometria;Sem bloqueio;Desenho em L;Código 0000|0|Senha longa ou biometria protegem seus dados se o celular for perdido. Desenhos simples e 0000 são fáceis de adivinhar.|bloqueio de tela",
            "Senhas e contas|Um colega pede sua senha do sistema da empresa \"só para adiantar um trabalho\". O certo é:|Não compartilhar;Passar por mensagem;Passar só a metade;Anotar num papel|0|Senha é pessoal. Se alguém precisa de acesso, deve pedir o próprio login para o responsável.|compartilhar senhas",
            "Senhas e contas|Uma pergunta de segurança como \"nome do seu primeiro animal\" pode ser perigosa porque:|A resposta pode estar nas redes;É difícil demais;O site esquece;Ela muda sozinha|0|Muitas respostas aparecem em fotos e posts. Use respostas falsas que só você saiba, guardadas no gerenciador de senhas.|perguntas de segurança",
            // ---------------------------------------------------------------- Sites e compras
            "Sites e compras online|O que significa o cadeado ao lado do endereço do site?|A conexão é criptografada;O site é honesto;A loja tem CNPJ;O produto é original|0|O cadeado (HTTPS) mostra que a conexão é protegida, mas golpistas também usam cadeado. Ele não garante que a loja é confiável.|cadeado e HTTPS",
            "Sites e compras online|Um site vende um celular de R$ 5.000 por R$ 799, só no Pix, com contador \"últimas unidades\". O que isso indica?|Possível loja falsa;Ótima promoção;Erro de digitação;Black Friday|0|Preço bom demais, pressa e pagamento só por Pix são sinais clássicos de loja falsa. Pesquise o CNPJ e a reputação antes.|loja falsa",
            "Sites e compras online|Qual endereço parece ser o site oficial de uma loja famosa chamada \"Magazine Exemplo\"?|magazineexemplo.com.br;magazine-exemplo-ofertas.xyz;rnagazineexemplo.com;ww2.magazinexemplo.net|0|Sites falsos usam terminações estranhas (.xyz), hífens extras e letras trocadas (rn no lugar de m). Digite o endereço oficial você mesmo.|domínio parecido",
            "Sites e compras online|Você recebe SMS: \"Sua encomenda está retida. Pague a taxa de R$ 9,90 neste link\". Você não esperava nada. O certo é:|Não clicar e conferir;Pagar a taxa;Responder o SMS;Passar o CPF|0|É o golpe da falsa taxa de entrega. Confira o rastreio só no site oficial dos Correios ou da loja.|falsa entrega",
            "Sites e compras online|No marketplace, o vendedor pede para fechar o negócio pelo WhatsApp e pagar por fora da plataforma. O risco é:|Perder a proteção da compra;Ganhar desconto;Entrega mais rápida;Nenhum|0|Pagando fora da plataforma você perde a garantia de devolução. Golpistas pedem isso de propósito.|pagamento fora",
            "Sites e compras online|Qual forma de pagamento online ajuda a proteger os dados do seu cartão?|Cartão virtual;Foto do cartão;Boleto de desconhecido;Depósito em conta pessoal|0|O cartão virtual tem número diferente do físico e pode ser apagado depois da compra. Se vazar, o prejuízo é menor.|cartão virtual",
            "Sites e compras online|Antes de pagar um boleto recebido por e-mail, o que vale conferir?|Nome do beneficiário;Cor do boleto;Tamanho da letra;Se tem logo|0|No boleto falso, o código de barras leva o dinheiro para outra pessoa. Confira no app do banco o nome de quem vai receber.|boleto falso",
            "Sites e compras online|Uma extensão de navegador promete \"cupons automáticos\" e pede permissão para \"ler e alterar todos os dados dos sites\". O mais prudente é:|Não instalar;Instalar e testar;Dar permissão total;Instalar duas|0|Extensões com permissões amplas podem ver senhas e dados de cartão. Instale só extensões conhecidas e necessárias.|extensões",
            // ---------------------------------------------------------------- Redes sociais
            "Redes sociais e privacidade|Postar fotos da viagem em tempo real, com localização, pode ser arriscado porque:|Mostra que a casa está vazia;Gasta a bateria;Diminui curtidas;Deixa a foto pesada|0|Avisar em tempo real onde você está mostra que sua casa está vazia. Prefira postar depois de voltar.|localização",
            "Redes sociais e privacidade|Um perfil com o nome de um famoso diz que você ganhou um sorteio e pede uma \"taxa de envio\" no Pix. Isso é:|Golpe do falso sorteio;Prêmio verdadeiro;Parceria da marca;Erro do app|0|Sorteios verdadeiros não cobram taxa. Perfis falsos copiam fotos de famosos e lojas para aplicar golpes.|falso sorteio",
            "Redes sociais e privacidade|Qual configuração ajuda a controlar quem vê suas postagens?|Perfil privado;Modo avião;Brilho alto;Notificações ligadas|0|Com o perfil privado, só quem você aprova vê suas fotos e informações.|privacidade",
            "Redes sociais e privacidade|Um teste divertido \"descubra seu nome de artista\" pede o nome da sua mãe, sua cidade natal e seu primeiro animal. O problema é:|São respostas de segurança;Nenhum problema;O teste é chato;Gasta internet|0|Essas são perguntas comuns de recuperação de conta. Golpistas usam esses testes para coletar respostas.|quizzes que coletam dados",
            "Redes sociais e privacidade|Uma notícia chocante chega no grupo sem fonte e com \"compartilhe antes que apaguem!\". Antes de repassar, você deve:|Checar em sites confiáveis;Repassar rápido;Mandar só para a família;Confiar no grupo|0|Fake news usam urgência e emoção. Procure a notícia em veículos conhecidos e em agências de checagem.|fake news",
            "Redes sociais e privacidade|Um app de lanterna pede acesso aos seus contatos, mensagens e localização. Isso indica:|Permissões exageradas;Funcionamento normal;Atualização do sistema;Uma lanterna melhor|0|Um app só deve pedir o que precisa. Lanterna não precisa de contatos nem mensagens: negue ou desinstale.|permissões",
            "Redes sociais e privacidade|Alguém que você conheceu online ameaça divulgar fotos íntimas se você não pagar. O que fazer?|Não pagar e denunciar;Pagar logo;Mandar mais fotos;Apagar tudo e calar|0|Isso é sextorsão, um crime. Não pague, guarde as provas (prints), bloqueie e denuncie à polícia e à plataforma. Peça ajuda a alguém de confiança.|sextorsão",
            "Redes sociais e privacidade|A conta de uma amiga manda: \"Estou vendendo minha geladeira, me faz um Pix que eu entrego\". O texto está estranho. O certo é:|Confirmar ligando para ela;Fazer o Pix;Mandar seu CPF;Compartilhar o anúncio|0|Contas invadidas são usadas para vender coisas falsas aos amigos. Fale com a pessoa por outro meio antes de pagar.|conta clonada"
    );

    private static List<String[]> rows() {
        List<String[]> l = new ArrayList<>();
        for (String line : DATA.split("\n")) l.add(line.split("\\|"));
        return l;
    }

    public static List<Question> pick(String theme, int n, boolean easy, Random rnd) {
        List<String[]> all = rows();
        List<String[]> same = new ArrayList<>(), other = new ArrayList<>();
        for (String[] r : all) {
            if (theme.equals("Geral") || r[0].equals(theme)) same.add(r);
            else other.add(r);
        }
        Collections.shuffle(same, rnd);
        Collections.shuffle(other, rnd);
        same.addAll(other);
        List<Question> out = new ArrayList<>();
        for (String[] r : same) {
            if (out.size() >= n) break;
            out.add(build(r, rnd));
        }
        return out;
    }

    private static Question build(String[] r, Random rnd) {
        Question q = new Question();
        q.stem = r[1];
        String[] opts = r[2].split(";");
        int correct = Integer.parseInt(r[3]);
        String expl = r[4];
        q.topic = r[5];
        List<Integer> idx = new ArrayList<>(List.of(0, 1, 2, 3));
        Collections.shuffle(idx, rnd);
        for (int i = 0; i < 4; i++) {
            int o = idx.get(i);
            q.options.add(opts[o]);
            if (o == correct) q.correct = i;
        }
        String right = opts[correct];
        for (int i = 0; i < 4; i++) {
            if (i == q.correct) q.explanations.add("Isso mesmo! " + expl);
            else q.explanations.add("\"" + q.options.get(i) + "\" não é a melhor resposta aqui. A certa é \"" + right + "\". " + expl);
        }
        return q;
    }

    /** Feedback montado sem IA (personalizado com as questões erradas). */
    public static String offlineFeedback(QuizRecord r, boolean easy) {
        int c = r.correct(), t = r.total();
        int pct = t == 0 ? 0 : c * 100 / t;
        List<String> wrongTopics = new ArrayList<>();
        List<String> wrongNums = new ArrayList<>();
        for (int i = 0; i < r.questions.size(); i++) {
            if (!r.questions.get(i).isRight()) {
                wrongNums.add(Integer.toString(i + 1));
                String tp = r.questions.get(i).topic;
                if (!tp.isEmpty() && !wrongTopics.contains(tp)) wrongTopics.add(tp);
            }
        }
        StringBuilder b = new StringBuilder();
        if (pct == 100) b.append(easy ? "Uau, você acertou tudo! " : "Parabéns! Você gabaritou o quiz (100%) e mostrou que está muito atento aos golpes do dia a dia. ");
        else if (pct >= 80) b.append(easy ? "Muito bem! Você acertou quase tudo (" + c + " de " + t + "). " : "Parabéns! Você teve um desempenho excelente ao acertar " + c + " de " + t + " questões (" + pct + "%). ");
        else if (pct >= 60) b.append(easy ? "Bom trabalho! Você acertou " + c + " de " + t + ". " : "Bom resultado! Você acertou " + c + " de " + t + " (" + pct + "%) e já domina boa parte do assunto. ");
        else b.append(easy ? "Você acertou " + c + " de " + t + ". Tudo bem, estamos aqui para aprender juntos! " : "Você acertou " + c + " de " + t + " (" + pct + "%) e demonstrou conhecer alguns conceitos básicos, mas vale reforçar alguns pilares. ");
        if (!wrongNums.isEmpty()) {
            b.append(easy ? "Dê uma olhadinha de novo na" + (wrongNums.size() > 1 ? "s questões " : " questão ") : "Os deslizes foram na" + (wrongNums.size() > 1 ? "s questões " : " questão "))
                    .append(String.join(", ", wrongNums));
            if (!wrongTopics.isEmpty()) b.append(easy ? ", que falava" + (wrongNums.size() > 1 ? "m" : "") + " sobre " : ", sobre ").append(String.join(", ", wrongTopics));
            b.append(". ");
        }
        b.append(easy ? "Lembre: na dúvida, não clique e pergunte para alguém de confiança. Você está indo muito bem!"
                : "Revise esses temas na aba Lições e continue praticando — cada quiz deixa você mais preparado contra golpes!");
        return b.toString();
    }
}
