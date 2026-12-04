package br.com.securecheck.screens;

import java.time.LocalDate;

/** As "Dicas do dia" da Home (muda a cada dia). */
final class Tips {

    private Tips() { }

    static final String[] NORMAL = {
            "Que tal dar férias para aquela sua senha antiga? Criar senhas fortes e diferentes para cada conta é o melhor superpoder para sua segurança!",
            "Ative a verificação em duas etapas no WhatsApp: é um PIN extra que impede que clonem sua conta.",
            "Recebeu um pedido de Pix de um \"parente\" com número novo? Ligue para o número antigo antes de transferir qualquer valor.",
            "Banco nenhum pede senha, código ou para instalar aplicativo por telefone. Na dúvida, desligue e ligue você para o banco.",
            "Preço bom demais, só no Pix e com pressa? Desconfie! Pesquise o CNPJ da loja e a reputação antes de comprar.",
            "O cadeado no navegador só mostra que a conexão é protegida — golpistas também usam. Confira sempre o endereço do site.",
            "Mantenha o celular e os aplicativos atualizados: as atualizações fecham brechas que os criminosos já conhecem.",
            "Wi-Fi aberto é ótimo para vídeo, não para banco. Para coisas importantes, use os dados móveis.",
            "O código de 6 números que chega por SMS é só seu. Quem pede esse código quer roubar sua conta.",
            "Diminua o limite do Pix no período da noite: se o celular for roubado, o prejuízo fica bem menor.",
            "Postar a viagem em tempo real mostra que sua casa está vazia. Que tal postar as fotos quando voltar?",
            "Arquivo com nome \"foto.jpg.exe\" ou \"boleto.pdf.scr\" é programa disfarçado. Não abra!",
            "Faça backup das suas fotos e documentos: se algo der errado, você não perde suas memórias.",
            "Prints de comprovante podem ser editados. Só entregue o produto quando o dinheiro cair na sua conta.",
            "Um gerenciador de senhas guarda todas as suas senhas com segurança. Você só precisa lembrar de uma!",
            "Recebeu um link encurtado (bit.ly e parecidos) de alguém que não conhece? Na dúvida, mande para o SecureCheck antes de abrir.",
            "Apps de lanterna não precisam dos seus contatos. Revise as permissões dos aplicativos de vez em quando.",
            "Vídeo do chefe ou de um famoso pedindo dinheiro? Pode ser deepfake. Confirme por outro canal.",
            "Golpistas usam pressa e medo. Respire, desconfie e confirme antes de agir.",
            "Boleto chegou por e-mail? Antes de pagar, confira no app do banco o nome de quem vai receber o dinheiro."
    };

    static String today() {
        int d = LocalDate.now().getDayOfYear();
        return NORMAL[d % NORMAL.length];
    }
}
