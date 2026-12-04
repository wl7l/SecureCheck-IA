package br.com.securecheck.data;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * Um material de estudo (lição). O conteúdo fica em arquivos de texto em
 * resources/materiais/NN.txt, num formato bem simples, para o grupo
 * conseguir editar ou criar lições novas sem mexer no código:
 *
 *   titulo: Nome da lição
 *   == normal            (versão normal)
 *   p: um parágrafo
 *   h: um subtítulo
 *   img: arquivo.jpg | legenda
 *   imgs: a.jpg | b.jpg
 *   dica: texto            alerta: texto
 *   lista: item ;; item ;; item
 *   passos: item ;; item ;; item
 *   check: item ;; item ;; item           (lista para marcar)
 *   sms: remetente | mensagem | golpe/seguro | explicação
 *   site: endereço | golpe/seguro | explicação
 *   mito: afirmação | mito/verdade | explicação
 *   quiz: pergunta | a ;; b ;; c | número da certa (1, 2, 3...) | explicação
 *   senha:                                 (testador de senhas)
 *   == facil             (versão do Modo Fácil, mesmo formato)
 */
public class Material {

    public String id;
    public String title = "";
    public final List<Block> normal = new ArrayList<>();
    public final List<Block> easy = new ArrayList<>();

    public List<Block> blocks(boolean easyMode) {
        return easyMode && !easy.isEmpty() ? easy : normal;
    }

    /** Um bloco de conteúdo (parágrafo, imagem, quiz...). */
    public static class Block {
        public String type;
        public String[] f;

        Block(String type, String[] f) {
            this.type = type;
            this.f = f;
        }

        public String get(int i) {
            return i < f.length ? f[i].trim() : "";
        }

        public List<String> items(int i) {
            List<String> l = new ArrayList<>();
            for (String s : get(i).split(";;")) if (!s.isBlank()) l.add(s.trim());
            return l;
        }
    }

    public static List<Material> loadAll() {
        List<Material> list = new ArrayList<>();
        for (int i = 1; i <= 30; i++) {
            String id = String.format("%02d", i);
            Material m = load(id);
            if (m != null) list.add(m);
        }
        return list;
    }

    public static Material load(String id) {
        try (InputStream in = Material.class.getResourceAsStream("/materiais/" + id + ".txt")) {
            if (in == null) return null;
            Material m = new Material();
            m.id = id;
            BufferedReader r = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8));
            List<Block> cur = m.normal;
            String line;
            while ((line = r.readLine()) != null) {
                String t = line.trim();
                if (t.isEmpty() || t.startsWith("#")) continue;
                if (t.startsWith("==")) {
                    cur = t.toLowerCase().contains("facil") || t.toLowerCase().contains("fácil") ? m.easy : m.normal;
                    continue;
                }
                int c = t.indexOf(':');
                if (c < 0) continue;
                String type = t.substring(0, c).trim().toLowerCase();
                String rest = t.substring(c + 1).trim();
                if (type.equals("titulo")) {
                    m.title = rest;
                    continue;
                }
                cur.add(new Block(type, rest.split("\\|", -1)));
            }
            return m;
        } catch (Exception e) {
            return null;
        }
    }
}
