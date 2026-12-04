package br.com.securecheck.screens;

import java.util.Locale;

/** Calcula (de forma simplificada) a força de uma senha para o testador das lições. */
final class PasswordMeter {

    private PasswordMeter() { }

    private static final String[] COMMON = {"123", "senha", "password", "qwerty", "abc", "admin", "brasil", "amor", "deus",
            "flamengo", "corinthians", "palmeiras", "iloveyou", "111", "000", "654321", "asdf"};

    /** Quantas tentativas (em bits) um atacante precisaria, mais ou menos. */
    static double bits(String pw) {
        if (pw == null || pw.isEmpty()) return 0;
        int pool = 0;
        if (pw.matches(".*[a-z].*")) pool += 26;
        if (pw.matches(".*[A-Z].*")) pool += 26;
        if (pw.matches(".*[0-9].*")) pool += 10;
        if (pw.matches(".*[^a-zA-Z0-9].*")) pool += 33;
        double b = pw.length() * (Math.log(Math.max(pool, 10)) / Math.log(2));
        String low = pw.toLowerCase(Locale.ROOT);
        for (String c : COMMON) if (low.contains(c)) b -= 14;
        if (low.matches(".*(19|20)\\d\\d.*")) b -= 8;
        if (pw.matches(".*(.)\\1\\1.*")) b -= 8;
        if (pw.matches("[0-9]+")) b -= 6;
        return Math.max(0, b);
    }

    static int score(String pw) {
        double b = bits(pw);
        if (b < 28) return 0;
        if (b < 40) return 1;
        if (b < 56) return 2;
        if (b < 72) return 3;
        return 4;
    }

    /** Tempo estimado para descobrir (computador testando 10 bilhões de senhas por segundo). */
    static String crackTime(String pw) {
        double seconds = Math.pow(2, bits(pw)) / 1e10 / 2;
        if (seconds < 1) return "descoberta na hora";
        if (seconds < 3600) return "descoberta em minutos";
        if (seconds < 86400 * 2) return "descoberta em horas";
        if (seconds < 86400 * 365) return "descoberta em dias ou meses";
        if (seconds < 86400 * 365 * 1000.0) return "levaria anos";
        return "levaria séculos";
    }

    static String tip(String pw) {
        if (pw.isEmpty()) return "Senhas longas (frases) são as mais fortes.";
        if (pw.length() < 10) return "Use pelo menos 12 caracteres — tamanho conta muito!";
        String low = pw.toLowerCase(Locale.ROOT);
        for (String c : COMMON) if (low.contains(c)) return "Evite palavras e sequências óbvias como \"" + c + "\".";
        if (low.matches(".*(19|20)\\d\\d.*")) return "Evite datas (aniversários são fáceis de descobrir).";
        if (!pw.matches(".*[^a-zA-Z0-9].*")) return "Coloque um símbolo (! @ # ?) para ficar ainda melhor.";
        if (!pw.matches(".*[A-Z].*")) return "Misture letras maiúsculas e minúsculas.";
        return "Ótima! Agora use uma senha diferente em cada conta.";
    }
}
