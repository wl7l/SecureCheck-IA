package br.com.securecheck.ui;

import java.awt.Graphics2D;
import java.util.ArrayList;
import java.util.List;

/**
 * Uma tela do app (Home, Estudos, Histórico, Ajustes...).
 *
 * Toda tela do protótipo tem a mesma estrutura:
 *   - fundo de partículas (rosa, cinza, verde, vermelho...);
 *   - título grande no topo (y = 21, fonte 48 bold);
 *   - conteúdo no meio (aqui com rolagem, caso não caiba);
 *   - barra de navegação embaixo (Home, Estudos, Histórico, Ajustes).
 *
 * Cada tela filha só precisa dizer o título, o fundo e montar o conteúdo
 * no método build().
 */
public abstract class Screen {

    public Assets.Bg bg = Assets.Bg.PINK;
    private Assets.Bg prevBg;
    private float bgT = 1;

    /** Troca o fundo com uma transição suave (ex.: cinza → verde ao acertar). */
    public void setBg(Assets.Bg b) {
        if (b == bg) return;
        prevBg = bg;
        bg = b;
        bgT = 0;
    }
    public String title = "SecureCheck";
    /** Aba destacada na barra de baixo: 0 Home, 1 Estudos, 2 Histórico, 3 Ajustes. */
    public int tab = 0;
    public boolean showNavbar = true;
    public boolean showTitle = true;

    /** Área do meio (rolável). */
    public Nodes.Scroll body;
    public Nodes.Column content;
    /** Centraliza o conteúdo na vertical (telas de resultado, ajustes...). */
    public boolean centerContent = false;
    /** Espaço livre antes do conteúdo (para imitar as posições do protótipo). */
    public float contentTopGap = 0;

    /** Janela de diálogo aberta por cima da tela (ou null). */
    public Modal modal;

    public final List<Nodes.Input> inputs = new ArrayList<>();
    public PhoneView view;

    /** Parte fixa logo abaixo do título (ex.: abas "Lições | Quiz"). Fica parada enquanto o resto rola. */
    public Nodes.Column header;
    /** Posição y onde começa a parte fixa (como no protótipo). */
    public float headerTop = -1;
    /** Espaço entre a parte fixa e o conteúdo. */
    public float headerGap = 27;
    private Group rootGroup;

    private RichText titleText;
    private float builtWidth = -1;
    private boolean dirty = true;

    /** Monta os elementos do conteúdo. */
    protected abstract void build(Nodes.Column c);

    /** Monta a parte fixa (opcional). */
    protected void buildHeader(Nodes.Column h) { }

    /** Monta a parte fixa de baixo (opcional), ex.: botão "Limpar histórico". */
    protected void buildFooter(Nodes.Column f) { }

    /** Onde fica a parte fixa de baixo (y do protótipo). */
    public float footerTop = 648;
    public Nodes.Column footer;

    /** Chamado quando a tela aparece. */
    public void onShow() { }

    /** Chamado quando a tela sai. */
    public void onHide() { }

    /** Tecla Esc / botão voltar. */
    public void onBack() { }

    /** Chamado quando o usuário digita numa caixa de texto da tela. */
    public void rebuildOnInput() { }

    /** Se a tela tem algo animando sem parar (ex.: "Verificando..."). */
    public boolean animating() {
        return false;
    }

    /** Pede para remontar a tela (ex.: depois de mudar um ajuste). */
    public void rebuild() {
        float keep = body != null ? body.target : 0;
        dirty = true;
        ensure();
        if (body != null) {
            body.target = keep;
            body.offset = keep;
            body.layout(body.x, body.y, body.w);
        }
        if (view != null) {
            view.syncInputs();
            view.repaint();
        }
    }

    public float titleBottom() {
        return 21 + 58 * Theme.scale();
    }

    public float bodyTop() {
        if (header != null && !header.children().isEmpty()) return header.y + header.h + headerGap * (Theme.bigText ? 0.7f : 1f);
        return showTitle ? titleBottom() + 14 + contentTopGap : contentTopGap;
    }

    public float bodyBottom() {
        if (footer != null && !footer.children().isEmpty()) return footer.y - 12;
        return showNavbar ? 797 : Theme.H;
    }

    public void ensure() {
        if (!dirty && builtWidth == Theme.W) return;
        dirty = false;
        builtWidth = Theme.W;
        inputs.clear();
        header = new Nodes.Column(0);
        header.pad(14, 0, 0);
        buildHeader(header);
        float ht = headerTop >= 0 ? Math.max(headerTop, titleBottom() + 14) : titleBottom() + 14;
        if (!header.children().isEmpty()) header.layout(0, ht + (Theme.bigText ? 8 : 0), Theme.W);
        footer = new Nodes.Column(10);
        footer.pad(19, 0, 0);
        buildFooter(footer);
        if (!footer.children().isEmpty()) {
            float fh = footer.measure(Theme.W);
            float fy = Math.min(footerTop, 790 - fh);
            footer.layout(0, fy, Theme.W);
        }
        content = new Nodes.Column(0);
        content.pad(19, 0, 12);
        build(content);
        collectInputs(header);
        collectInputs(footer);
        collectInputs(content);
        float top = bodyTop();
        body = new Nodes.Scroll(content, bodyBottom() - top);
        body.centerWhenSmall = centerContent;
        body.barX = Theme.W - 10;
        body.layout(0, top, Theme.W);
        rootGroup = new Group();
        if (!header.children().isEmpty()) rootGroup.add(header);
        rootGroup.add(body);
        if (!footer.children().isEmpty()) rootGroup.add(footer);
        titleText = new RichText(title, Theme.title(), 700, 48).align(RichText.Align.CENTER);
    }

    private void collectInputs(Node n) {
        if (n instanceof Nodes.Input) inputs.add((Nodes.Input) n);
        for (Node c : n.children()) collectInputs(c);
    }

    /** Reposiciona depois que algum elemento mudou de tamanho. */
    public void relayout() {
        if (header != null && !header.children().isEmpty()) header.layout(header.x, header.y, header.w);
        if (body != null) body.layout(body.x, body.y, body.w);
        if (footer != null && !footer.children().isEmpty()) footer.layout(footer.x, footer.y, footer.w);
    }

    public void paint(Graphics2D g) {
        ensure();
        g.setColor(Theme.screenBase());
        g.fillRect(0, 0, Theme.W, Theme.H);
        if (!Theme.highContrast) {
            if (prevBg != null && bgT < 1) {
                Fx.cover(g, Assets.background(prevBg), 0, 0, Theme.W, Theme.H);
                java.awt.Composite oc = g.getComposite();
                g.setComposite(java.awt.AlphaComposite.getInstance(java.awt.AlphaComposite.SRC_OVER, (float) Fx.ease(bgT)));
                Fx.cover(g, Assets.background(bg), 0, 0, Theme.W, Theme.H);
                g.setComposite(oc);
            } else {
                Fx.coverCached(g, Assets.background(bg), "bg" + bg + Theme.dark, Theme.W, Theme.H);
            }
        }
        paintBackgroundExtras(g);
        if (showTitle) {
            titleText.paint(g, 0, 21, Theme.W);
        }
        if (header != null && !header.children().isEmpty()) header.paint(g);
        body.paint(g);
        if (footer != null && !footer.children().isEmpty()) footer.paint(g);
        paintOverlayExtras(g);
    }

    /** Para telas que desenham algo atrás do conteúdo. */
    protected void paintBackgroundExtras(Graphics2D g) { }

    /** Para telas que desenham algo por cima do conteúdo. */
    protected void paintOverlayExtras(Graphics2D g) { }

    public Node root() {
        ensure();
        return rootGroup;
    }

    /** Recipiente invisível do tamanho da tela inteira. */
    public static class Group extends Node {
        public Group() {
            x = 0; y = 0; w = Theme.W; h = Theme.H;
        }

        @Override
        public float measure(float width) {
            return Theme.H;
        }

        @Override
        public void layout(float x, float y, float width) { }

        @Override
        public void paint(Graphics2D g) {
            paintChildren(g);
        }
    }

    public boolean tick(float dt) {
        ensure();
        boolean a = rootGroup.tick(dt);
        if (bgT < 1) {
            bgT = Math.min(1, bgT + dt / 0.45f);
            a = true;
        }
        if (modal != null) a |= modal.tick(dt);
        return a || animating();
    }

    public void openModal(Modal m) {
        this.modal = m;
        m.screen = this;
        if (view != null) view.repaint();
    }

    public void closeModal() {
        if (modal != null) modal.closing = true;
    }

    public void requestRepaint() {
        if (view != null) view.repaint();
    }
}
