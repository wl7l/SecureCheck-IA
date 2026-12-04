package br.com.securecheck.ui;

import javax.swing.BorderFactory;
import javax.swing.JPanel;
import javax.swing.JScrollPane;
import javax.swing.KeyStroke;
import javax.swing.SwingUtilities;
import javax.swing.Timer;
import javax.swing.text.JTextComponent;
import java.awt.AlphaComposite;
import java.awt.Color;
import java.awt.Cursor;
import java.awt.Graphics;
import java.awt.Graphics2D;
import java.awt.Rectangle;
import java.awt.datatransfer.DataFlavor;
import java.awt.dnd.DnDConstants;
import java.awt.dnd.DropTarget;
import java.awt.dnd.DropTargetAdapter;
import java.awt.dnd.DropTargetDropEvent;
import java.awt.event.KeyEvent;
import java.awt.event.MouseAdapter;
import java.awt.event.MouseEvent;
import java.awt.event.MouseWheelEvent;
import java.awt.geom.AffineTransform;
import java.awt.image.BufferedImage;
import java.io.File;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;
import java.util.function.IntConsumer;

/**
 * O "celular" na tela do computador.
 *
 * Desenha a tela atual no tamanho do protótipo (402 x 874) e aumenta ou
 * diminui tudo para caber na janela — assim fica igual ao Penpot em
 * qualquer monitor. Também cuida de:
 *   - cliques, mouse por cima (hover) e rolagem;
 *   - animação de troca de tela (deslizar, igual ao protótipo);
 *   - barra de navegação de baixo;
 *   - caixas de texto de verdade para digitar;
 *   - arrastar e soltar arquivos na janela.
 */
public class PhoneView extends JPanel {

    private Screen current;
    private Screen previous;
    private BufferedImage previousShot;
    private float transT = 1;
    private int transDir = 0;
    private long lastTick = System.nanoTime();

    private double scale = 1, offX, offY;
    private Node hoverNode, pressNode;
    private Nodes.Scroll dragScroll;
    private float dragStartY, dragStartOffset, pressX, pressY;
    private boolean dragging;
    private int hoverTab = -1;
    private final float[] tabHover = new float[4];

    private String toast;
    private float toastT;
    private long toastUntil;

    private final Map<JTextComponent, JScrollPane> wrappers = new HashMap<>();

    /** Quem trata o clique nas abas de baixo. */
    public IntConsumer onTab;
    /** Quem trata arquivos soltos na janela. */
    public Consumer<File> onFileDropped;

    // posições das abas na imagem da barra (731 x 121 px, desenhada em 19,807 364x60)
    private static final String[] TAB_IMG = {"tab_home.png", "tab_estudos.png", "tab_historico.png", "tab_ajustes.png"};
    private static final float[][] TAB_RECT = {
            {19 + 0 * 0.498f, 104 * 0.498f},
            {19 + 193 * 0.498f, 135 * 0.498f},
            {19 + 392 * 0.498f, 148 * 0.498f},
            {19 + 605 * 0.498f, 126 * 0.498f}};
    private static final float[][] TAB_HIT = {{0, 97}, {97, 202}, {202, 298}, {298, 402}};

    public PhoneView() {
        setLayout(null);
        setFocusable(true);
        setBackground(Color.BLACK);
        MouseAdapter m = new MouseAdapter() {
            @Override public void mouseMoved(MouseEvent e) { moved(e); }
            @Override public void mouseDragged(MouseEvent e) { dragged(e); }
            @Override public void mousePressed(MouseEvent e) { pressed(e); }
            @Override public void mouseReleased(MouseEvent e) { released(e); }
            @Override public void mouseExited(MouseEvent e) { setHover(null); hoverTab = -1; }
            @Override public void mouseWheelMoved(MouseWheelEvent e) { wheel(e); }
        };
        addMouseListener(m);
        addMouseMotionListener(m);
        addMouseWheelListener(m);

        getInputMap(WHEN_IN_FOCUSED_WINDOW).put(KeyStroke.getKeyStroke(KeyEvent.VK_ESCAPE, 0), "voltar");
        getActionMap().put("voltar", new javax.swing.AbstractAction() {
            @Override
            public void actionPerformed(java.awt.event.ActionEvent e) {
                if (current == null) return;
                if (current.modal != null) current.closeModal();
                else current.onBack();
            }
        });

        if (!java.awt.GraphicsEnvironment.isHeadless()) new DropTarget(this, new DropTargetAdapter() {
            @Override
            public void drop(DropTargetDropEvent ev) {
                try {
                    ev.acceptDrop(DnDConstants.ACTION_COPY);
                    @SuppressWarnings("unchecked")
                    List<File> files = (List<File>) ev.getTransferable().getTransferData(DataFlavor.javaFileListFlavor);
                    if (!files.isEmpty() && onFileDropped != null) onFileDropped.accept(files.get(0));
                } catch (Exception ignored) { }
            }
        });

        Timer timer = new Timer(15, e -> tick());
        timer.start();
    }

    // ================================================================== navegação

    /**
     * Troca de tela com animação.
     * @param dir 1 = avança (desliza para a esquerda), -1 = volta, 0 = troca suave (fade)
     */
    public void show(Screen s, int dir) {
        if (current != null) {
            current.onHide();
            previous = current;
            previousShot = snapshot(current);
            transT = 0;
            transDir = dir;
        }
        current = s;
        s.view = this;
        s.ensure();
        hoverNode = null;
        pressNode = null;
        syncInputs();
        s.onShow();
        repaint();
    }

    public Screen current() {
        return current;
    }

    private float revealX, revealY;

    /**
     * Começa uma transição de tema: guarda uma "foto" da tela atual e depois
     * revela o tema novo num círculo que cresce a partir do ponto (x, y).
     */
    public void beginReveal(float x, float y) {
        if (current == null) return;
        computeScale();
        previousShot = snapshot(current);
        if (current.showNavbar) {
            Graphics2D g = previousShot.createGraphics();
            Fx.quality(g);
            g.scale(scale, scale);
            paintNavbar(g);
            g.dispose();
        }
        revealX = x;
        revealY = y;
        transT = 0;
        transDir = 2;
    }

    /** Remonta a tela atual (depois de mudar Ajustes). */
    public void refresh() {
        if (current != null) {
            current.rebuild();
            syncInputs();
        }
        for (JScrollPane sp : wrappers.values()) styleField((JTextComponent) sp.getViewport().getView());
        repaint();
    }

    private BufferedImage snapshot(Screen s) {
        int w = Math.max(1, (int) Math.round(Theme.W * scale));
        int h = Math.max(1, (int) Math.round(Theme.H * scale));
        BufferedImage img = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = img.createGraphics();
        Fx.quality(g);
        g.scale(scale, scale);
        s.paint(g);
        g.dispose();
        return img;
    }

    public void toast(String msg) {
        toast = msg;
        toastUntil = System.currentTimeMillis() + 2600;
        repaint();
    }

    // ================================================================== desenho

    private void computeScale() {
        double sx = getWidth() / (double) Theme.W;
        double sy = getHeight() / (double) Theme.H;
        scale = Math.min(sx, sy);
        offX = (getWidth() - Theme.W * scale) / 2;
        offY = (getHeight() - Theme.H * scale) / 2;
    }

    @Override
    protected void paintComponent(Graphics g0) {
        computeScale();
        Graphics2D g = (Graphics2D) g0.create();
        Fx.quality(g);
        // bordas fora do "celular"
        Color base = Theme.screenBase();
        g.setColor(Theme.dark || Theme.highContrast ? Theme.mix(base, Color.BLACK, 0.5) : Theme.hex("#efe3ea"));
        g.fillRect(0, 0, getWidth(), getHeight());
        if (current == null) {
            g.dispose();
            return;
        }
        AffineTransform t0 = g.getTransform();
        g.translate(offX, offY);
        g.clipRect(0, 0, (int) Math.ceil(Theme.W * scale), (int) Math.ceil(Theme.H * scale));
        g.scale(scale, scale);

        float e = (float) Fx.ease(transT);
        if (transT < 1 && previousShot != null) {
            if (transDir == 2) {
                // revelação circular (troca de tema)
                current.paint(g);
                if (current.showNavbar) paintNavbar(g);
                double maxR = Math.hypot(Math.max(revealX, Theme.W - revealX), Math.max(revealY, Theme.H - revealY));
                double r = maxR * Fx.easeOut(transT);
                java.awt.geom.Area outside = new java.awt.geom.Area(new java.awt.geom.Rectangle2D.Float(0, 0, Theme.W, Theme.H));
                outside.subtract(new java.awt.geom.Area(new java.awt.geom.Ellipse2D.Double(revealX - r, revealY - r, r * 2, r * 2)));
                java.awt.Shape oc = g.getClip();
                g.clip(outside);
                drawShot(g, 0);
                g.setClip(oc);
            } else if (transDir == 0) {
                current.paint(g);
                java.awt.Composite oc = g.getComposite();
                g.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, 1 - e));
                drawShot(g, 0);
                g.setComposite(oc);
            } else {
                float dx = Theme.W * e * -transDir;
                AffineTransform t = g.getTransform();
                drawShot(g, dx);
                g.translate(dx + Theme.W * transDir, 0);
                current.paint(g);
                g.setTransform(t);
            }
        } else {
            current.paint(g);
        }
        if (current.showNavbar && !(transDir == 2 && transT < 1)) paintNavbar(g);
        if (current.modal != null) current.modal.paint(g);
        paintToast(g);
        g.setTransform(t0);
        g.dispose();
    }

    private void drawShot(Graphics2D g, float dx) {
        AffineTransform t = g.getTransform();
        g.translate(dx, 0);
        g.scale(1 / scale, 1 / scale);
        g.drawImage(previousShot, 0, 0, null);
        g.setTransform(t);
    }

    private void paintNavbar(Graphics2D g) {
        // um leve degradê para separar a barra do conteúdo quando há rolagem
        if (current.body != null && current.body.canScroll()) {
            Color b = Theme.screenBase();
            java.awt.GradientPaint gp = new java.awt.GradientPaint(0, 772, Theme.alpha(b, 0), 0, 800, Theme.alpha(b, Theme.highContrast ? 1 : 0.85));
            g.setPaint(gp);
            g.fillRect(0, 772, Theme.W, 102);
            g.setColor(Theme.alpha(b, Theme.highContrast ? 1 : 0.85));
            g.fillRect(0, 800, Theme.W, 74);
        }
        for (int i = 0; i < 4; i++) {
            boolean active = i == current.tab;
            Color c = active ? Theme.tabActive() : Theme.mix(Theme.tabInactive(), Theme.tabActive(), tabHover[i] * 0.6);
            BufferedImage img = Assets.tinted(TAB_IMG[i], c);
            float x = TAB_RECT[i][0], w = TAB_RECT[i][1];
            float h = 121 * 0.498f;
            float lift = tabHover[i] * 2;
            AffineTransform t = g.getTransform();
            if (Theme.innerShadowAlpha() > 0) {
                // sombra interna da barra (como no protótipo) – aproximada com um contorno escuro deslocado
                java.awt.Composite oc = g.getComposite();
                g.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, (float) Theme.innerShadowAlpha() * 0.6f));
                g.drawImage(Assets.tinted(TAB_IMG[i], Color.BLACK), Math.round(x + 1), Math.round(807 + 1 - lift), Math.round(w), Math.round(h), null);
                g.setComposite(oc);
            }
            g.drawImage(img, Math.round(x), Math.round(807 - lift), Math.round(w), Math.round(h), null);
            g.setTransform(t);
        }
    }

    private void paintToast(Graphics2D g) {
        boolean show = toast != null && System.currentTimeMillis() < toastUntil;
        if (toast == null) return;
        RichText rt = new RichText(toast, Color.WHITE, 700, 16).align(RichText.Align.CENTER).shadow(false);
        float tw = 330;
        float th = rt.layout(tw - 32) + 24;
        float y = 760 - th - 6 + (1 - (float) Fx.easeOut(toastT)) * 20;
        java.awt.Composite oc = g.getComposite();
        g.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, Math.max(0, Math.min(1, toastT))));
        Fx.box(g, (Theme.W - tw) / 2, y, tw, th, 20, Theme.alpha(Theme.deep(), 0.94), false, true, Theme.buttonBorder());
        rt.paint(g, (Theme.W - tw) / 2 + 16, y + 12, tw - 32);
        g.setComposite(oc);
        if (!show && toastT <= 0.01f) toast = null;
    }

    // ================================================================== animação

    private void tick() {
        long now = System.nanoTime();
        float dt = Math.min(0.05f, (now - lastTick) / 1e9f);
        lastTick = now;
        if (current == null) return;
        boolean anim = current.tick(dt);
        if (transT < 1) {
            transT = Math.min(1, transT + dt / (transDir == 2 ? 0.55f : 0.32f));
            anim = true;
            if (transT >= 1) {
                previous = null;
                previousShot = null;
                syncInputs();
            }
        }
        for (int i = 0; i < 4; i++) {
            float tgt = hoverTab == i ? 1 : 0;
            if (Math.abs(tabHover[i] - tgt) > 0.01f) {
                tabHover[i] += (tgt - tabHover[i]) * Math.min(1, dt * 14);
                anim = true;
            } else tabHover[i] = tgt;
        }
        boolean showToast = toast != null && System.currentTimeMillis() < toastUntil;
        if (toast != null) {
            float tg = showToast ? 1 : 0;
            if (Math.abs(toastT - tg) > 0.01f) {
                toastT += (tg - toastT) * Math.min(1, dt * 10);
                anim = true;
            } else {
                toastT = tg;
                if (!showToast) toast = null;
                anim = true;
            }
        }
        if (anim) {
            syncInputs();
            repaint();
        }
    }

    // ================================================================== mouse

    private float lx(MouseEvent e) {
        return (float) ((e.getX() - offX) / scale);
    }

    private float ly(MouseEvent e) {
        return (float) ((e.getY() - offY) / scale);
    }

    private Node pickAt(float x, float y) {
        if (current == null || transT < 1) return null;
        if (current.modal != null) {
            Modal m = current.modal;
            if (m.closing) return null;
            if (!m.inside(x, y)) return null;
            return m.root().pick(x, y);
        }
        if (current.showNavbar && y >= 797) return null;
        return current.root().pick(x, y);
    }

    private int tabAt(float x, float y) {
        if (current == null || !current.showNavbar || current.modal != null) return -1;
        if (y < 797 || y > Theme.H) return -1;
        for (int i = 0; i < 4; i++) if (x >= TAB_HIT[i][0] && x < TAB_HIT[i][1]) return i;
        return -1;
    }

    private void setHover(Node n) {
        if (hoverNode == n) return;
        if (hoverNode != null) hoverNode.hover = false;
        hoverNode = n;
        if (n != null) n.hover = true;
        repaint();
    }

    private void moved(MouseEvent e) {
        float x = lx(e), y = ly(e);
        Node n = pickAt(x, y);
        setHover(n);
        hoverTab = tabAt(x, y);
        boolean hand = (n != null && n.wantsHandCursor()) || hoverTab >= 0;
        setCursor(Cursor.getPredefinedCursor(hand ? Cursor.HAND_CURSOR : Cursor.DEFAULT_CURSOR));
    }

    private void pressed(MouseEvent e) {
        requestFocusInWindow();
        float x = lx(e), y = ly(e);
        pressX = x;
        pressY = y;
        dragging = false;
        if (current == null) return;
        Node n = pickAt(x, y);
        pressNode = n;
        if (n != null) n.pressed = true;
        dragScroll = current.modal != null
                ? (current.modal.inside(x, y) ? current.modal.root().pickScroll(x, y) : null)
                : (y < 797 ? current.root().pickScroll(x, y) : null);
        if (dragScroll != null) {
            dragStartY = y;
            dragStartOffset = dragScroll.target;
        }
        repaint();
    }

    private void dragged(MouseEvent e) {
        float y = ly(e);
        if (dragScroll != null && (dragging || Math.abs(y - pressY) > 7)) {
            dragging = true;
            if (pressNode != null) {
                pressNode.pressed = false;
                pressNode = null;
            }
            dragScroll.target = dragStartOffset - (y - dragStartY);
            dragScroll.offset = Math.max(0, Math.min(dragScroll.maxOffset(), dragScroll.target));
            dragScroll.target = dragScroll.offset;
            syncInputs();
            repaint();
        }
    }

    private void released(MouseEvent e) {
        float x = lx(e), y = ly(e);
        if (current == null) return;
        if (current.modal != null && current.modal.closing) {
            dragging = false;
            dragScroll = null;
            pressNode = null;
            return;
        }
        if (current.modal != null && !dragging) {
            Modal m = current.modal;
            if (!m.inside(x, y) && !m.inside(pressX, pressY) && m.dismissOnBackdrop) {
                current.closeModal();
                repaint();
                return;
            }
        }
        Node n = pickAt(x, y);
        Node p = pressNode;
        if (p != null) p.pressed = false;
        pressNode = null;
        if (!dragging && p != null && p == n && p.clickable()) {
            p.onClick.run();
        } else if (!dragging && p == null) {
            int tab = tabAt(x, y);
            if (tab >= 0 && tab == tabAt(pressX, pressY) && onTab != null) onTab.accept(tab);
        }
        dragging = false;
        dragScroll = null;
        repaint();
    }

    private void wheel(MouseWheelEvent e) {
        if (current == null) return;
        float x = lx(e), y = ly(e);
        Nodes.Scroll s = current.modal != null ? current.modal.root().pickScroll(x, y) : current.root().pickScroll(x, y);
        if (s != null) {
            s.scrollBy((float) (e.getPreciseWheelRotation() * 48));
            repaint();
        }
    }

    // ================================================================== caixas de texto

    /** Coloca os campos de digitação de verdade em cima dos espaços reservados. */
    public void syncInputs() {
        computeScale();
        java.util.Set<JTextComponent> used = new java.util.HashSet<>();
        if (current != null && transT >= 1 && current.modal == null) {
            for (Nodes.Input in : current.inputs) {
                JTextComponent f = in.field;
                used.add(f);
                JScrollPane sp = wrappers.computeIfAbsent(f, k -> {
                    JScrollPane p = new JScrollPane(k);
                    p.setOpaque(false);
                    p.getViewport().setOpaque(false);
                    p.setBorder(BorderFactory.createEmptyBorder());
                    p.setVerticalScrollBarPolicy(JScrollPane.VERTICAL_SCROLLBAR_NEVER);
                    p.setHorizontalScrollBarPolicy(JScrollPane.HORIZONTAL_SCROLLBAR_NEVER);
                    p.setWheelScrollingEnabled(true);
                    styleField(k);
                    k.getDocument().addDocumentListener(new javax.swing.event.DocumentListener() {
                        void changed() { SwingUtilities.invokeLater(() -> { if (current != null) current.rebuildOnInput(); repaint(); }); }
                        public void insertUpdate(javax.swing.event.DocumentEvent e) { changed(); }
                        public void removeUpdate(javax.swing.event.DocumentEvent e) { changed(); }
                        public void changedUpdate(javax.swing.event.DocumentEvent e) { }
                    });
                    add(p);
                    return p;
                });
                float top = in.y - in.scrollOffsetAbove();
                // só mostra se estiver inteiro dentro de todas as áreas roláveis acima dele
                boolean vis = in.visible && isShown(in);
                for (Node p = in.parent; p != null && vis; p = p.parent) {
                    if (p instanceof Nodes.Scroll) {
                        float st = p.y - p.scrollOffsetAbove();
                        if (top + 8 < st || top + in.h - 8 > st + p.h) vis = false;
                    }
                }
                float pad = 10;
                Rectangle r = new Rectangle(
                        (int) Math.round(offX + (in.x + pad) * scale),
                        (int) Math.round(offY + (top + pad) * scale),
                        (int) Math.round((in.w - pad * 2) * scale),
                        (int) Math.round((in.h - pad * 2) * scale));
                if (!r.equals(sp.getBounds())) sp.setBounds(r);
                float fsz = (float) (Theme.fs(in.fontSize) * scale);
                if (Math.abs(f.getFont().getSize2D() - fsz) > 0.1f) f.setFont(Theme.fixedFont(400, fsz));
                if (sp.isVisible() != vis) sp.setVisible(vis);
            }
        }
        for (Map.Entry<JTextComponent, JScrollPane> en : wrappers.entrySet()) {
            if (!used.contains(en.getKey()) && en.getValue().isVisible()) en.getValue().setVisible(false);
        }
    }

    private static boolean isShown(Node n) {
        for (Node p = n; p != null; p = p.parent) if (!p.visible) return false;
        return true;
    }

    private void styleField(JTextComponent f) {
        f.setOpaque(false);
        f.setBorder(BorderFactory.createEmptyBorder(2, 2, 2, 2));
        f.setForeground(Color.WHITE);
        f.setCaretColor(Color.WHITE);
        f.setSelectionColor(Theme.alpha(Theme.HOT, 0.6));
        f.setSelectedTextColor(Color.WHITE);
        if (f instanceof javax.swing.JTextArea) {
            ((javax.swing.JTextArea) f).setLineWrap(true);
            ((javax.swing.JTextArea) f).setWrapStyleWord(true);
        }
    }

    @Override
    public void doLayout() {
        super.doLayout();
        syncInputs();
    }
}
