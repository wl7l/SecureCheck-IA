package br.com.securecheck.ai;

import java.util.List;

/**
 * Um "cérebro" de IA que o app pode usar (Gemini do Google ou Claude da Anthropic).
 * Os dois recebem: instruções do sistema + partes da mensagem (texto, imagem, PDF, vídeo...)
 * e devolvem o texto da resposta.
 */
public interface AiProvider {

    String name();

    String complete(String system, List<Part> parts, boolean wantJson, int maxTokens) throws AiException;

    /** Se este provedor entende o tipo de arquivo (ex.: "video/mp4"). */
    boolean supports(String mime);

    /** Uma parte da mensagem: texto ou arquivo. */
    class Part {
        public final String text;
        public final byte[] data;
        public final String mime;
        public final String fileName;

        private Part(String text, byte[] data, String mime, String fileName) {
            this.text = text;
            this.data = data;
            this.mime = mime;
            this.fileName = fileName;
        }

        public static Part text(String t) {
            return new Part(t, null, null, null);
        }

        public static Part file(byte[] data, String mime, String name) {
            return new Part(null, data, mime, name);
        }

        public boolean isText() {
            return text != null;
        }
    }

    /** Erro ao falar com a IA, com uma mensagem amigável para mostrar ao usuário. */
    class AiException extends Exception {
        public final boolean network;

        public AiException(String friendly, boolean network) {
            super(friendly);
            this.network = network;
        }
    }
}
