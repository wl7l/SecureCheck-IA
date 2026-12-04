package br.com.securecheck.ai;

import br.com.securecheck.data.Analysis;

import javax.imageio.ImageIO;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * Análise LOCAL (feita no próprio computador, antes da IA):
 *  - descobre o tipo real do arquivo pelos primeiros bytes ("assinatura");
 *  - percebe extensão falsa (ex.: "foto.jpg.exe");
 *  - procura macros em documentos do Office, JavaScript em PDFs,
 *    executáveis dentro de .zip, links suspeitos em textos...
 *
 * O relatório vai junto para a IA, que dá o veredito final.
 * Sem internet, esse relatório é usado pelo OfflineAnalyzer.
 */
public final class Inspector {

    private Inspector() { }

    /** O que a inspeção descobriu. */
    public static class Report {
        public Analysis.Kind kind = Analysis.Kind.ARQUIVO;
        public String realType = "desconhecido";
        public String mime = "application/octet-stream";
        public final List<String> facts = new ArrayList<>();
        public final List<String> redFlags = new ArrayList<>();
        public final List<String> goodSigns = new ArrayList<>();
        public int risk;           // 0..100 (só local)
        public byte[] attach;      // o que pode ser mandado para a IA
        public String attachMime;
        public String textContent; // conteúdo legível (texto/HTML/scripts)
        public final List<String> urls = new ArrayList<>();

        public String asText() {
            StringBuilder b = new StringBuilder();
            b.append("Tipo real detectado: ").append(realType).append('\n');
            for (String f : facts) b.append("- ").append(f).append('\n');
            if (!redFlags.isEmpty()) {
                b.append("Sinais de alerta encontrados localmente:\n");
                for (String f : redFlags) b.append("  ! ").append(f).append('\n');
            }
            if (!goodSigns.isEmpty()) {
                b.append("Sinais tranquilizadores:\n");
                for (String f : goodSigns) b.append("  + ").append(f).append('\n');
            }
            if (!urls.isEmpty()) {
                b.append("Links encontrados: ").append(String.join(", ", urls.subList(0, Math.min(15, urls.size())))).append('\n');
            }
            return b.toString();
        }
    }

    private static final Set<String> EXEC = Set.of("exe", "msi", "bat", "cmd", "com", "scr", "pif", "vbs", "vbe", "js", "jse",
            "wsf", "wsh", "ps1", "jar", "apk", "xapk", "dmg", "pkg", "app", "sh", "run", "bin", "lnk", "hta", "cpl", "reg",
            "iso", "img", "msc", "dll", "appx", "deb", "rpm", "command");
    private static final Set<String> MACRO_EXT = Set.of("docm", "xlsm", "pptm", "dotm", "xltm", "xlam", "ppsm");

    // =============================================================== arquivos

    public static Report inspectFile(File f) {
        Report r = new Report();
        String name = f.getName();
        String lower = name.toLowerCase(Locale.ROOT);
        String ext = lower.contains(".") ? lower.substring(lower.lastIndexOf('.') + 1) : "";
        long size = f.length();
        r.facts.add("Nome do arquivo: " + name);
        r.facts.add("Tamanho: " + human(size));

        byte[] data;
        try {
            data = size <= 400L * 1024 * 1024 ? Files.readAllBytes(f.toPath()) : head(f, 4 * 1024 * 1024);
        } catch (Exception e) {
            r.facts.add("Não foi possível ler o arquivo: " + e.getMessage());
            r.risk = 30;
            return r;
        }
        r.facts.add("SHA-256: " + sha256(data));

        String sig = signature(data);
        r.realType = sig;
        r.mime = mimeOf(sig, ext);
        r.kind = kindOf(r.mime, sig);

        // extensão dupla do tipo "foto.jpg.exe" / "boleto.pdf .scr"
        String[] parts = lower.split("\\.");
        if (parts.length >= 3 && EXEC.contains(ext)) {
            r.redFlags.add("Extensão dupla escondendo um programa (\"." + parts[parts.length - 2] + "." + ext + "\")");
            r.risk += 45;
        }
        if (name.contains("‮")) {
            r.redFlags.add("O nome usa um caractere invisível que inverte o texto para disfarçar a extensão");
            r.risk += 50;
        }
        if (EXEC.contains(ext) || sig.startsWith("Programa")) {
            r.redFlags.add("É um programa/instalador que pode executar ações no computador ou celular (" + (ext.isEmpty() ? sig : "." + ext) + ")");
            r.risk += 35;
        }
        if (MACRO_EXT.contains(ext)) {
            r.redFlags.add("Documento do Office com macros habilitadas (." + ext + ")");
            r.risk += 35;
        }
        // tipo real diferente da extensão
        String expected = mimeOf("?", ext);
        if (!ext.isEmpty() && !expected.equals("application/octet-stream") && !sig.equals("desconhecido")
                && !sameFamily(expected, r.mime)) {
            r.redFlags.add("A extensão diz \"." + ext + "\", mas o conteúdo real é " + sig);
            r.risk += 40;
        }

        // análises específicas
        if (sig.startsWith("ZIP") || sig.startsWith("Documento Office") || sig.startsWith("Aplicativo Android")) inspectZip(data, r);
        if (sig.equals("PDF")) inspectPdf(data, r);
        if (sig.startsWith("Programa")) inspectBinaryStrings(data, r);
        if (r.mime.startsWith("text/") || sig.startsWith("Texto") || sig.startsWith("Página HTML") || sig.startsWith("Script")) {
            String txt = new String(data, 0, Math.min(data.length, 60_000), StandardCharsets.UTF_8);
            r.textContent = txt;
            Report t = inspectText(txt);
            r.redFlags.addAll(t.redFlags);
            r.urls.addAll(t.urls);
            r.risk += t.risk / 2;
            if (txt.matches("(?s).*(<script|eval\\(|document\\.write|atob\\(|fromCharCode).*")) {
                r.redFlags.add("Contém código que executa no navegador (script) e pode estar ofuscado");
                r.risk += 15;
            }
        }

        // anexos para a IA
        if (r.mime.startsWith("image/")) {
            prepareImage(data, r);
            r.goodSigns.add("Imagens comuns não executam código sozinhas");
        } else if (r.mime.equals("application/pdf") || r.mime.startsWith("video/") || r.mime.startsWith("audio/")) {
            if (data.length <= 300L * 1024 * 1024) {
                r.attach = data;
                r.attachMime = r.mime;
            }
            if (r.mime.startsWith("video/") || r.mime.startsWith("audio/")) r.goodSigns.add("Arquivos de mídia comuns não executam código sozinhos");
        }
        r.risk = Math.min(100, r.risk);
        return r;
    }

    private static boolean sameFamily(String a, String b) {
        if (a.equals(b)) return true;
        String fa = a.split("/")[0], fb = b.split("/")[0];
        if (fa.equals("image") && fb.equals("image")) return true;
        if ((fa.equals("video") || fa.equals("audio")) && (fb.equals("video") || fb.equals("audio"))) return true;
        if (a.contains("zip") || b.contains("zip") || a.contains("officedocument") || b.contains("officedocument")) {
            return (a.contains("zip") || a.contains("office") || a.contains("android") || a.contains("java"))
                    && (b.contains("zip") || b.contains("office") || b.contains("android") || b.contains("java"));
        }
        if (fa.equals("text") && fb.equals("text")) return true;
        return false;
    }

    private static byte[] head(File f, int n) throws java.io.IOException {
        try (java.io.InputStream in = Files.newInputStream(f.toPath())) {
            return in.readNBytes(n);
        }
    }

    /** Descobre o tipo pelos "números mágicos" do começo do arquivo. */
    static String signature(byte[] d) {
        if (d.length < 4) return d.length == 0 ? "arquivo vazio" : "desconhecido";
        if (b(d, 0, 0x89, 0x50, 0x4E, 0x47)) return "Imagem PNG";
        if (b(d, 0, 0xFF, 0xD8, 0xFF)) return "Imagem JPEG";
        if (s(d, 0, "GIF8")) return "Imagem GIF";
        if (s(d, 0, "RIFF") && d.length > 12 && s(d, 8, "WEBP")) return "Imagem WEBP";
        if (s(d, 0, "RIFF") && d.length > 12 && s(d, 8, "WAVE")) return "Áudio WAV";
        if (s(d, 0, "RIFF") && d.length > 12 && s(d, 8, "AVI ")) return "Vídeo AVI";
        if (s(d, 0, "BM")) return "Imagem BMP";
        if (d.length > 12 && s(d, 4, "ftyp")) {
            String brand = new String(d, 8, 4, StandardCharsets.ISO_8859_1);
            if (brand.startsWith("hei") || brand.startsWith("mif1") || brand.startsWith("heix")) return "Imagem HEIC";
            if (brand.startsWith("M4A")) return "Áudio M4A";
            if (brand.startsWith("qt")) return "Vídeo MOV";
            if (brand.startsWith("3g")) return "Vídeo 3GP";
            return "Vídeo MP4";
        }
        if (b(d, 0, 0x1A, 0x45, 0xDF, 0xA3)) return "Vídeo WEBM/MKV";
        if (s(d, 0, "ID3") || b(d, 0, 0xFF, 0xFB) || b(d, 0, 0xFF, 0xF3)) return "Áudio MP3";
        if (s(d, 0, "OggS")) return "Áudio OGG";
        if (s(d, 0, "fLaC")) return "Áudio FLAC";
        if (s(d, 0, "%PDF")) return "PDF";
        if (b(d, 0, 0x50, 0x4B, 0x03, 0x04) || b(d, 0, 0x50, 0x4B, 0x05, 0x06)) {
            String inside = new String(d, 0, Math.min(d.length, 8000), StandardCharsets.ISO_8859_1);
            if (inside.contains("AndroidManifest.xml") || inside.contains("classes.dex")) return "Aplicativo Android (APK)";
            if (inside.contains("word/")) return "Documento Office (Word)";
            if (inside.contains("xl/")) return "Documento Office (Excel)";
            if (inside.contains("ppt/")) return "Documento Office (PowerPoint)";
            if (inside.contains("META-INF/MANIFEST.MF")) return "Programa Java (JAR)";
            return "ZIP compactado";
        }
        if (s(d, 0, "Rar!")) return "RAR compactado";
        if (b(d, 0, 0x37, 0x7A, 0xBC, 0xAF)) return "7-Zip compactado";
        if (b(d, 0, 0x1F, 0x8B)) return "GZIP compactado";
        if (s(d, 0, "MZ")) return "Programa do Windows (EXE/DLL)";
        if (b(d, 0, 0x7F, 0x45, 0x4C, 0x46)) return "Programa do Linux/Android (ELF)";
        if (b(d, 0, 0xCF, 0xFA, 0xED, 0xFE) || b(d, 0, 0xCA, 0xFE, 0xBA, 0xBE)) return "Programa do Mac";
        if (b(d, 0, 0xD0, 0xCF, 0x11, 0xE0)) return "Documento Office antigo (DOC/XLS)";
        if (b(d, 0, 0x4C, 0x00, 0x00, 0x00)) return "Programa (atalho LNK do Windows)";
        String start = new String(d, 0, Math.min(d.length, 2000), StandardCharsets.UTF_8).trim().toLowerCase(Locale.ROOT);
        if (start.startsWith("<!doctype html") || start.startsWith("<html") || start.contains("<head")) return "Página HTML";
        if (start.startsWith("#!")) return "Script (Linux/Mac)";
        if (start.startsWith("{\\rtf")) return "Documento RTF";
        if (looksText(d)) return "Texto";
        return "desconhecido";
    }

    private static boolean looksText(byte[] d) {
        int n = Math.min(d.length, 4000), bad = 0;
        for (int i = 0; i < n; i++) {
            int c = d[i] & 0xFF;
            if (c < 9 || (c > 13 && c < 32)) bad++;
        }
        return bad < n / 50 + 1;
    }

    private static boolean b(byte[] d, int off, int... v) {
        if (d.length < off + v.length) return false;
        for (int i = 0; i < v.length; i++) if ((d[off + i] & 0xFF) != v[i]) return false;
        return true;
    }

    private static boolean s(byte[] d, int off, String t) {
        if (d.length < off + t.length()) return false;
        return new String(d, off, t.length(), StandardCharsets.ISO_8859_1).equals(t);
    }

    static String mimeOf(String sig, String ext) {
        switch (sig) {
            case "Imagem PNG": return "image/png";
            case "Imagem JPEG": return "image/jpeg";
            case "Imagem GIF": return "image/gif";
            case "Imagem WEBP": return "image/webp";
            case "Imagem BMP": return "image/bmp";
            case "Imagem HEIC": return "image/heic";
            case "Áudio WAV": return "audio/wav";
            case "Áudio MP3": return "audio/mp3";
            case "Áudio OGG": return "audio/ogg";
            case "Áudio FLAC": return "audio/flac";
            case "Áudio M4A": return "audio/aac";
            case "Vídeo AVI": return "video/avi";
            case "Vídeo MP4": return "video/mp4";
            case "Vídeo MOV": return "video/quicktime";
            case "Vídeo 3GP": return "video/3gpp";
            case "Vídeo WEBM/MKV": return "video/webm";
            case "PDF": return "application/pdf";
            case "Página HTML": return "text/html";
            case "Texto": return "text/plain";
            case "Aplicativo Android (APK)": return "application/vnd.android.package-archive";
            case "Documento Office (Word)": return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
            case "Documento Office (Excel)": return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
            case "Documento Office (PowerPoint)": return "application/vnd.openxmlformats-officedocument.presentationml.presentation";
            case "ZIP compactado": return "application/zip";
            case "Programa Java (JAR)": return "application/java-archive";
            case "Programa do Windows (EXE/DLL)": return "application/x-msdownload";
            default: break;
        }
        switch (ext) {
            case "png": return "image/png";
            case "jpg": case "jpeg": return "image/jpeg";
            case "gif": return "image/gif";
            case "webp": return "image/webp";
            case "bmp": return "image/bmp";
            case "heic": case "heif": return "image/heic";
            case "mp4": case "m4v": return "video/mp4";
            case "mov": return "video/quicktime";
            case "avi": return "video/avi";
            case "webm": case "mkv": return "video/webm";
            case "3gp": return "video/3gpp";
            case "mp3": return "audio/mp3";
            case "wav": return "audio/wav";
            case "ogg": case "opus": return "audio/ogg";
            case "m4a": case "aac": return "audio/aac";
            case "pdf": return "application/pdf";
            case "txt": case "log": case "csv": case "eml": return "text/plain";
            case "htm": case "html": return "text/html";
            case "zip": return "application/zip";
            case "docx": case "docm": return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
            case "xlsx": case "xlsm": return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
            case "pptx": case "pptm": return "application/vnd.openxmlformats-officedocument.presentationml.presentation";
            case "apk": return "application/vnd.android.package-archive";
            case "exe": case "dll": case "msi": return "application/x-msdownload";
            case "jar": return "application/java-archive";
            default: return "application/octet-stream";
        }
    }

    static Analysis.Kind kindOf(String mime, String sig) {
        if (mime.startsWith("image/")) return Analysis.Kind.IMAGEM;
        if (mime.startsWith("video/")) return Analysis.Kind.VIDEO;
        if (mime.startsWith("audio/")) return Analysis.Kind.AUDIO;
        if (mime.equals("application/pdf") || mime.contains("officedocument") || sig.startsWith("Documento") || mime.startsWith("text/"))
            return Analysis.Kind.DOCUMENTO;
        return Analysis.Kind.ARQUIVO;
    }

    private static void inspectZip(byte[] data, Report r) {
        int count = 0;
        List<String> names = new ArrayList<>();
        try (ZipInputStream z = new ZipInputStream(new ByteArrayInputStream(data))) {
            ZipEntry e;
            while ((e = z.getNextEntry()) != null && count < 3000) {
                count++;
                String n = e.getName();
                String ln = n.toLowerCase(Locale.ROOT);
                if (names.size() < 25) names.add(n);
                String ext = ln.contains(".") ? ln.substring(ln.lastIndexOf('.') + 1) : "";
                if (ln.endsWith("vbaproject.bin")) {
                    r.redFlags.add("O documento tem MACROS (código VBA) — muito usado em golpes por e-mail");
                    r.risk += 40;
                }
                if (ln.contains("externallinks") || (ln.endsWith(".rels") && false)) {
                    r.redFlags.add("O documento puxa conteúdo externo da internet");
                    r.risk += 10;
                }
                if (ln.endsWith("activex1.xml") || ln.contains("oleobject")) {
                    r.redFlags.add("O documento tem objetos embutidos (OLE/ActiveX)");
                    r.risk += 20;
                }
                if (EXEC.contains(ext) && !ln.startsWith("meta-inf")) {
                    r.redFlags.add("Dentro do compactado há um programa: " + n);
                    r.risk += 35;
                }
                if (ln.equals("androidmanifest.xml")) {
                    r.facts.add("É um aplicativo Android (APK) — só instale apps da loja oficial");
                    r.risk += 25;
                }
                if (e.getMethod() == ZipEntry.DEFLATED && (e.getExtra() != null && e.getExtra().length > 0) && n.isEmpty()) r.risk += 0;
            }
        } catch (Exception ex) {
            r.facts.add("Não foi possível abrir o conteúdo compactado (pode estar protegido por senha)");
            r.risk += 15;
        }
        if (!names.isEmpty()) r.facts.add("Conteúdo (" + count + " itens): " + String.join(", ", names) + (count > names.size() ? "..." : ""));
        if (r.realType.startsWith("Documento Office") && r.redFlags.isEmpty()) r.goodSigns.add("Documento sem macros nem objetos embutidos");
    }

    private static void inspectPdf(byte[] data, Report r) {
        String s = new String(data, StandardCharsets.ISO_8859_1);
        int js = count(s, "/JavaScript") + count(s, "/JS ");
        int open = count(s, "/OpenAction") + count(s, "/AA ");
        int launch = count(s, "/Launch");
        int embedded = count(s, "/EmbeddedFile");
        int pages = count(s, "/Type /Page") + count(s, "/Type/Page") - count(s, "/Type /Pages") - count(s, "/Type/Pages");
        if (pages > 0) r.facts.add("Páginas (aprox.): " + pages);
        if (js > 0) { r.redFlags.add("O PDF contém JavaScript (" + js + "x)"); r.risk += 30; }
        if (launch > 0) { r.redFlags.add("O PDF tenta abrir/executar outro programa (/Launch)"); r.risk += 45; }
        if (embedded > 0) { r.redFlags.add("O PDF tem arquivos escondidos dentro (/EmbeddedFile)"); r.risk += 25; }
        if (open > 0 && js > 0) { r.redFlags.add("O PDF executa uma ação automática ao abrir"); r.risk += 15; }
        Matcher m = Pattern.compile("/URI\\s*\\(([^)]{4,300})\\)").matcher(s);
        Set<String> urls = new LinkedHashSet<>();
        while (m.find() && urls.size() < 20) urls.add(m.group(1));
        r.urls.addAll(urls);
        for (String u : urls) {
            Report t = inspectText(u);
            r.redFlags.addAll(t.redFlags);
            r.risk += t.risk / 3;
        }
        if (js == 0 && launch == 0 && embedded == 0) r.goodSigns.add("PDF sem JavaScript, sem arquivos embutidos e sem comandos de execução");
    }

    private static void inspectBinaryStrings(byte[] data, Report r) {
        StringBuilder cur = new StringBuilder();
        Set<String> urls = new LinkedHashSet<>();
        int lim = Math.min(data.length, 30 * 1024 * 1024);
        for (int i = 0; i < lim; i++) {
            int c = data[i] & 0xFF;
            if (c >= 32 && c < 127) cur.append((char) c);
            else {
                if (cur.length() >= 8) {
                    String t = cur.toString();
                    Matcher m = URL.matcher(t);
                    while (m.find() && urls.size() < 25) urls.add(m.group());
                }
                cur.setLength(0);
            }
        }
        r.urls.addAll(urls);
        String all = new String(data, 0, lim, StandardCharsets.ISO_8859_1).toLowerCase(Locale.ROOT);
        String[] sus = {"keylog", "getasynckeystate", "virtualallocex", "createremotethread", "writeprocessmemory",
                "bitcoin", "your files have been encrypted", "ransom", "mimikatz", "powershell -enc", "cmd.exe /c"};
        for (String k : sus) if (all.contains(k)) { r.redFlags.add("Trecho suspeito dentro do programa: \"" + k + "\""); r.risk += 15; }
    }

    private static void prepareImage(byte[] data, Report r) {
        try {
            String mime = r.mime;
            boolean okType = mime.equals("image/png") || mime.equals("image/jpeg") || mime.equals("image/webp") || mime.equals("image/heic");
            if (okType && data.length < 3_500_000) {
                r.attach = data;
                r.attachMime = mime;
                return;
            }
            BufferedImage img = ImageIO.read(new ByteArrayInputStream(data));
            if (img == null) {
                if (okType) { r.attach = data; r.attachMime = mime; }
                return;
            }
            int max = 2000;
            double s = Math.min(1, max / (double) Math.max(img.getWidth(), img.getHeight()));
            BufferedImage out = new BufferedImage((int) (img.getWidth() * s), (int) (img.getHeight() * s), BufferedImage.TYPE_INT_RGB);
            Graphics2D g = out.createGraphics();
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            g.setColor(java.awt.Color.WHITE);
            g.fillRect(0, 0, out.getWidth(), out.getHeight());
            g.drawImage(img, 0, 0, out.getWidth(), out.getHeight(), null);
            g.dispose();
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            ImageIO.write(out, "jpg", bo);
            r.attach = bo.toByteArray();
            r.attachMime = "image/jpeg";
            r.facts.add("Dimensões: " + img.getWidth() + " x " + img.getHeight() + " px");
        } catch (Exception ignored) { }
    }

    // =============================================================== textos e links

    static final Pattern URL = Pattern.compile("(?i)\\b((?:https?://|www\\.)[^\\s\"'<>()]+|[a-z0-9][a-z0-9.-]*\\.(?:com|net|org|br|info|xyz|top|club|online|site|shop|store|click|link|live|io|co|me|app|ru|cn|tk|ml|ga|cf|gq|pw|vip|bet|win|zip|mov|icu|cyou|buzz|sbs|lat)(?:\\.br)?(?:/[^\\s\"'<>()]*)?)");

    private static final String[] SHORTENERS = {"bit.ly", "tinyurl", "cutt.ly", "encurtador", "is.gd", "t.co", "rebrand.ly", "shorturl", "ow.ly", "rb.gy", "s.id", "tiny.cc"};
    private static final String[] BAD_TLD = {".xyz", ".top", ".club", ".online", ".site", ".click", ".link", ".live", ".ru", ".cn", ".tk", ".ml", ".ga", ".cf", ".gq", ".pw", ".vip", ".bet", ".win", ".zip", ".mov", ".icu", ".cyou", ".buzz", ".sbs", ".lat", ".shop"};
    private static final String[] BRANDS = {"itau", "bradesco", "santander", "caixa", "bancodobrasil", "nubank", "picpay", "mercadopago",
            "mercadolivre", "magalu", "magazineluiza", "americanas", "shopee", "amazon", "netflix", "whatsapp", "instagram", "facebook", "receita",
            "serasa", "correios", "detran", "inss", "pix", "paypal", "apple", "microsoft", "google", "outlook", "gmail"};
    private static final String[][] PHRASES = {
            {"mudei de número", "Pessoa dizendo que \"mudou de número\" (golpe clássico do WhatsApp)"},
            {"mudei de numero", "Pessoa dizendo que \"mudou de número\" (golpe clássico do WhatsApp)"},
            {"número novo", "Pessoa dizendo que tem \"número novo\""},
            {"pix", "Pedido envolvendo Pix"},
            {"transfer", "Pedido de transferência de dinheiro"},
            {"urgente", "Tom de urgência para você agir sem pensar"},
            {"imediatamente", "Tom de urgência para você agir sem pensar"},
            {"últimas horas", "Pressão de tempo (\"últimas horas\")"},
            {"bloquead", "Ameaça de bloqueio de conta"},
            {"suspens", "Ameaça de suspensão de conta"},
            {"código de verificação", "Pedido de código de verificação (nunca compartilhe!)"},
            {"codigo de verificacao", "Pedido de código de verificação (nunca compartilhe!)"},
            {"código que chegou", "Pedido de código recebido por SMS"},
            {"senha", "Menção a senha"},
            {"cpf", "Pedido ou menção ao CPF"},
            {"parabéns", "Promessa de prêmio (\"parabéns\")"},
            {"você ganhou", "Promessa de prêmio"},
            {"voce ganhou", "Promessa de prêmio"},
            {"sorteado", "Promessa de prêmio/sorteio"},
            {"resgat", "Convite para \"resgatar\" algo"},
            {"clique", "Pressão para clicar em link"},
            {"atualize seus dados", "Pedido para \"atualizar dados\""},
            {"atualizar cadastro", "Pedido para \"atualizar cadastro\""},
            {"taxa de liberação", "Cobrança de \"taxa\" para liberar algo"},
            {"taxa de entrega", "Cobrança de taxa de entrega inesperada"},
            {"encomenda", "Menção a encomenda/entrega"},
            {"renda extra", "Promessa de dinheiro fácil"},
            {"ganhe dinheiro", "Promessa de dinheiro fácil"},
            {"investimento garantido", "Promessa de investimento garantido"},
            {"dobrar", "Promessa de dobrar dinheiro"},
            {"boleto", "Menção a boleto (cuidado com boletos falsos)"},
            {"empréstimo", "Oferta de empréstimo"},
            {"cartão clonado", "Alerta falso de cartão clonado"},
            {"central de segurança", "Contato se passando por \"central de segurança\""},
            {"mãe", "Mensagem que pode estar se passando por familiar"},
            {"filho", "Mensagem que pode estar se passando por familiar"},
    };

    public static Report inspectText(String text) {
        Report r = new Report();
        r.kind = Analysis.Kind.MENSAGEM;
        r.realType = "Texto digitado";
        r.mime = "text/plain";
        String t = text == null ? "" : text;
        String low = t.toLowerCase(Locale.ROOT);
        Matcher m = URL.matcher(t);
        Set<String> urls = new LinkedHashSet<>();
        while (m.find() && urls.size() < 20) urls.add(m.group(1));
        r.urls.addAll(urls);
        if (!urls.isEmpty() && t.trim().split("\\s+").length <= 3) r.kind = Analysis.Kind.SITE;

        for (String u : urls) checkUrl(u, r);

        Set<String> seen = new LinkedHashSet<>();
        for (String[] p : PHRASES) {
            if (low.contains(p[0]) && seen.add(p[1])) {
                r.redFlags.add(p[1]);
                r.risk += p[0].equals("senha") || p[0].equals("mãe") || p[0].equals("filho") || p[0].equals("boleto") || p[0].equals("encomenda") ? 4 : 12;
            }
        }
        if (low.contains("r$") || low.matches("(?s).*\\d+,\\d{2}.*")) {
            r.facts.add("Envolve valores em dinheiro");
            r.risk += 5;
        }
        r.risk = Math.min(100, r.risk);
        return r;
    }

    private static void checkUrl(String u, Report r) {
        String url = u.toLowerCase(Locale.ROOT);
        String host = url.replaceFirst("^https?://", "").replaceFirst("^www\\.", "");
        int slash = host.indexOf('/');
        if (slash >= 0) host = host.substring(0, slash);
        host = host.replaceFirst(":\\d+$", "");
        r.facts.add("Endereço analisado: " + host);
        if (url.startsWith("http://")) { r.redFlags.add("O link não usa conexão segura (http em vez de https)"); r.risk += 10; }
        if (host.startsWith("xn--") || host.contains(".xn--")) { r.redFlags.add("Endereço com letras disfarçadas (punycode)"); r.risk += 35; }
        if (host.matches("\\d+\\.\\d+\\.\\d+\\.\\d+")) { r.redFlags.add("O link usa número de IP em vez de nome de site"); r.risk += 30; }
        if (u.contains("@") && u.indexOf('@') < Math.max(u.indexOf('/', 8), 9999)) { r.redFlags.add("O link tem '@', truque para esconder o site real"); r.risk += 20; }
        for (String s : SHORTENERS) if (host.contains(s)) { r.redFlags.add("Link encurtado: esconde o endereço verdadeiro (" + s + ")"); r.risk += 15; break; }
        for (String t : BAD_TLD) if (host.endsWith(t)) { r.redFlags.add("Terminação de site muito usada em golpes (" + t + ")"); r.risk += 18; break; }
        if (host.split("\\.").length > 4) { r.redFlags.add("Endereço com muitos subdomínios (pode imitar um site conhecido)"); r.risk += 12; }
        if (host.matches(".*\\d.*") && host.matches(".*(0|1|3|5)[a-z].*")) { r.redFlags.add("Letras trocadas por números no endereço (ex.: 0 no lugar de o)"); r.risk += 12; }
        if (host.startsWith("ww2.") || host.startsWith("www2.") || host.startsWith("wvw.")) { r.redFlags.add("Começa com \"" + host.substring(0, host.indexOf('.') + 1) + "\" em vez de \"www.\" — comum em sites falsos"); r.risk += 15; }
        String[] bait = {"ganha", "premio", "prêmio", "bonus", "bônus", "gratis", "gratuito", "promo", "sorteio", "bet", "aposta", "cassino", "casino", "login", "seguranca", "segurança", "atualiza", "verifica", "desbloque", "resgate", "pix", "renda"};
        for (String b : bait) if (host.contains(b)) { r.redFlags.add("O nome do site usa isca (\"" + b + "\")"); r.risk += 14; break; }
        for (String brand : BRANDS) {
            if (brand.length() < 4) continue;
            if (host.contains(brand)) {
                String[] official = {brand + ".com", brand + ".com.br", brand + ".gov.br", brand + ".net"};
                boolean ok = false;
                for (String o : official) if (host.equals(o) || host.endsWith("." + o)) ok = true;
                if (!ok && !host.endsWith(".gov.br")) {
                    r.redFlags.add("Usa o nome \"" + brand + "\" mas não é o endereço oficial");
                    r.risk += 30;
                }
                break;
            }
        }
        if (host.endsWith(".gov.br")) r.goodSigns.add("Domínio de governo brasileiro (.gov.br)");
    }

    // =============================================================== util

    static String human(long n) {
        if (n < 1024) return n + " bytes";
        if (n < 1024 * 1024) return String.format(Locale.ROOT, "%.1f KB", n / 1024.0);
        if (n < 1024L * 1024 * 1024) return String.format(Locale.ROOT, "%.1f MB", n / 1048576.0);
        return String.format(Locale.ROOT, "%.2f GB", n / 1073741824.0);
    }

    static int count(String s, String sub) {
        int c = 0, i = 0;
        while ((i = s.indexOf(sub, i)) >= 0) { c++; i += sub.length(); }
        return c;
    }

    static String sha256(byte[] d) {
        try {
            byte[] h = MessageDigest.getInstance("SHA-256").digest(d);
            StringBuilder b = new StringBuilder();
            for (byte x : h) b.append(String.format("%02x", x));
            return b.toString();
        } catch (Exception e) {
            return "?";
        }
    }
}
