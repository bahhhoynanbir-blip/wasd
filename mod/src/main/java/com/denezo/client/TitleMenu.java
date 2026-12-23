package com.denezo.client;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

import net.fabricmc.fabric.api.client.screen.v1.ScreenEvents;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.client.gui.screens.multiplayer.JoinMultiplayerScreen;
import net.minecraft.client.gui.screens.options.OptionsScreen;
import net.minecraft.client.gui.screens.worldselection.SelectWorldScreen;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;

/**
 * Denezo ana menüsü: vanilla başlık ekranının yerine geçer.
 * Arka plan: hazır resim (title_girl.png). Sadece saç şeritleri (title_hair.png) dalgalanır; çizim yoktur.
 * Butonlar solda, yarı saydam cam.
 */
public final class TitleMenu extends Screen {
    // ------------------------------------------------------------ resim

    private static final Identifier GIRL = Identifier.fromNamespaceAndPath(DenezoClient.MOD_ID, "textures/gui/title_girl.png");
    private static final Identifier HAIR = Identifier.fromNamespaceAndPath(DenezoClient.MOD_ID, "textures/gui/title_hair.png");
    private static int phW = 2859, phH = 1614, phStrip = 6;
    private static List<int[]> strips;          // {seg, şerit, x0, x1}
    private static int photoState;              // 0 bilinmiyor, 1 hazır, -1 yok

    public static boolean photoReady() {
        if (photoState != 0) return photoState > 0;
        photoState = -1;
        try (InputStream in = TitleMenu.class.getResourceAsStream("/assets/denezoclient/title_hair.txt")) {
            if (in == null) return false;
            if (Minecraft.getInstance().getResourceManager().getResource(GIRL).isEmpty()) return false;
            BufferedReader br = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8));
            List<int[]> list = new ArrayList<>();
            String line;
            while ((line = br.readLine()) != null) {
                if (line.isEmpty() || line.charAt(0) == '#') continue;
                String[] t = line.split(" ");
                if (t[0].equals("T")) {
                    phW = Integer.parseInt(t[1]); phH = Integer.parseInt(t[2]); phStrip = Integer.parseInt(t[3]);
                } else if (t[0].equals("S")) {
                    list.add(new int[]{Integer.parseInt(t[1]), Integer.parseInt(t[2]), Integer.parseInt(t[3]), Integer.parseInt(t[4])});
                }
            }
            strips = list;
            photoState = 1;
        } catch (Exception e) {
            photoState = -1;
        }
        return photoState > 0;
    }

    /** Resmi ekrana kaplar (sağa yaslı), fareyle hafif kayar; saç şeritlerini sinüsle kaydırır. */
    public static void drawPhoto(GuiGraphics g, int sw, int sh, int mouseX, int mouseY, double sec) {
        drawPhoto(g, sw, sh, mouseX, mouseY, sec, 255);
    }

    /** Yarı saydam blit: alpha 255 ise doğrulanmış eski çağrı, değilse renk parametreli blit (DOĞRULANMADI). */
    private static void tex(GuiGraphics g, net.minecraft.resources.Identifier id, int x, int y, float u, float v,
                            int w, int h, int rw, int rh, int tw, int th, int alpha) {
        if (alpha >= 255) g.blit(RenderPipelines.GUI_TEXTURED, id, x, y, u, v, w, h, rw, rh, tw, th);
        else g.blit(RenderPipelines.GUI_TEXTURED, id, x, y, u, v, w, h, rw, rh, tw, th, (alpha << 24) | 0xFFFFFF);
    }

    public static void drawPhoto(GuiGraphics g, int sw, int sh, int mouseX, int mouseY, double sec, int alpha) {
        float sc = Math.max(sw / (float) phW, sh / (float) phH) * 1.02f;
        float px = -(mouseX / (float) sw) * 8f, py = -((mouseY - sh / 2f) / sh) * 6f;
        float fx = sw - phW * sc + px, fy = (sh - phH * sc) / 2f + py;
        tex(g, GIRL, Math.round(fx), Math.round(fy),
                0f, 0f, Math.round(phW * sc), Math.round(phH * sc), phW, phH, phW, phH, alpha);
        float k = Cfg.hairWave / 100f;
        if (k <= 0f) return;
        float rs = phW / 1906f;
        for (int[] s : strips) {
            int row = s[1], x0 = s[2], x1 = s[3];
            float ty = row * phStrip;
            float wgt = Math.max(0.04f, Math.min(1f, (ty / rs - 120f) / 520f));
            float amp = (s[0] == 0 ? 22f : 9f) * rs * wgt * k;
            float dx = (float) (Math.sin(sec * 1.7 + ty / rs * 0.0052 + x0 / rs * 0.0016) * amp
                    + Math.sin(sec * 0.8 + ty / rs * 0.003) * amp * 0.45);
            int dxs = Math.round(fx + (x0 + dx) * sc);
            int dy0 = Math.round(fy + ty * sc), dy1 = Math.round(fy + (ty + phStrip) * sc);
            int dw = Math.max(1, Math.round((x1 - x0) * sc));
            if (dy1 <= dy0) continue;
            tex(g, HAIR, dxs, dy0, (float) x0, ty, dw, dy1 - dy0, x1 - x0, phStrip, phW, phH, alpha);
        }
    }

    // ------------------------------------------------------------ ana ekranı değiştirme

    public static void register() {
        ScreenEvents.AFTER_INIT.register((client, screen, w, h) -> {
            if (screen.getClass() == TitleScreen.class) {
                client.execute(() -> {
                    if (client.screen == screen) client.setScreen(new TitleMenu());
                });
            }
        });
    }

    // ------------------------------------------------------------ ekran

    private record Btn(String label, int x, int y, int w, int h) {}

    private final List<Btn> btns = new ArrayList<>();
    private final float[] hov = new float[8];
    private final long openTime = System.currentTimeMillis();
    private long lastNs = System.nanoTime();

    public TitleMenu() {
        super(Component.literal("Denezo Client"));
    }

    @Override
    public boolean shouldCloseOnEsc() { return false; }

    @Override
    public boolean isPauseScreen() { return false; }

    private void hit(Btn b, Runnable run) {
        // sadece tıklamayı dinler, çizilmez
        addWidget(Button.builder(Component.empty(), x -> run.run()).bounds(b.x(), b.y(), b.w(), b.h()).build());
    }

    @Override
    protected void init() {
        btns.clear();
        Minecraft mc = Minecraft.getInstance();
        int bw = Math.max(170, Math.min(240, (int) (this.width * 0.27)));
        int bh = 26, gap = 6;
        int x = Math.max(20, (int) (this.width * 0.06));
        int y = (int) (this.height * 0.42);
        int half = (bw - gap) / 2;
        Btn a = new Btn("Tek Oyunculu", x, y, bw, bh);
        Btn b = new Btn("Çok Oyunculu", x, y + (bh + gap), bw, bh);
        Btn c = new Btn("Denezo Modülleri", x, y + 2 * (bh + gap), bw, bh);
        Btn d = new Btn("Ayarlar", x, y + 3 * (bh + gap), half, bh);
        Btn e = new Btn("Oyundan Çık", x + half + gap, y + 3 * (bh + gap), bw - half - gap, bh);
        btns.add(a); btns.add(b); btns.add(c); btns.add(d); btns.add(e);
        hit(a, () -> mc.setScreen(new SelectWorldScreen(this)));
        hit(b, () -> mc.setScreen(new JoinMultiplayerScreen(this)));
        hit(c, () -> mc.setScreen(new ModListScreen()));
        hit(d, () -> mc.setScreen(new OptionsScreen(this, mc.options)));
        hit(e, mc::stop);
    }

    @Override
    public void renderBackground(GuiGraphics g, int mouseX, int mouseY, float delta) {
        // arka plan render() içinde çizilir; vanilla panorama/bulanıklık çizilmesin
    }

    @Override
    public void render(GuiGraphics g, int mouseX, int mouseY, float delta) {
        long now = System.nanoTime();
        float dt = Math.min(0.1f, (now - lastNs) / 1e9f);
        lastNs = now;
        double sec = System.currentTimeMillis() / 1000.0;
        int sw = this.width, sh = this.height;

        if (photoReady()) {
            g.fill(0, 0, sw, sh, 0xFFB9A8DC);
            drawPhoto(g, sw, sh, mouseX, mouseY, sec);
        } else {
            g.fillGradient(0, 0, sw, sh, 0xFFA79AE4, 0xFF8A7DD2);
        }

        long since = System.currentTimeMillis() - openTime;
        int x = Math.max(20, (int) (this.width * 0.06));

        // başlık: harfler hafifçe sallanır
        String title = "DENEZO";
        int ty = (int) (this.height * 0.14);
        g.pose().pushMatrix();
        g.pose().translate(x, ty);
        g.pose().scale(4f, 4f);
        int cx = 0;
        for (int i = 0; i < title.length(); i++) {
            String ch = String.valueOf(title.charAt(i));
            int bob = (int) Math.round(Math.sin(sec * 2.2 + i * 0.8) * 0.8);
            g.drawString(this.font, ch, cx + 1, bob + 1, 0xFF1A0F3A, false);
            g.drawString(this.font, ch, cx, bob, 0xFFFFFFFF, false);
            cx += this.font.width(ch) + 1;
        }
        g.pose().popMatrix();
        g.drawString(this.font, "C  L  I  E  N  T", x + 2, ty + 40, 0xFFFFFFFF, true);

        // cam butonlar
        for (int i = 0; i < btns.size(); i++) {
            Btn b = btns.get(i);
            boolean over = Ui.in(mouseX, mouseY, b.x(), b.y(), b.w(), b.h());
            hov[i] += ((over ? 1f : 0f) - hov[i]) * Math.min(1f, dt * 14f);
            float e = Math.max(0f, Math.min(1f, (since - i * 70L) / 400f));
            int bx = b.x() + (int) ((1f - e) * -26), by = b.y();
            int alpha = (int) (e * (86 + 70 * hov[i]));
            Ui.rr(g, bx, by, b.w(), b.h(), 6, (alpha << 24) | (Ui.mix(0x7A7A8C, 0xB8B0D8, hov[i]) & 0xFFFFFF));
            g.fill(bx + 6, by + 1, bx + b.w() - 6, by + 2, ((int) (e * (60 + 80 * hov[i])) << 24) | 0xFFFFFF);
            int tw = this.font.width(b.label());
            g.drawString(this.font, b.label(), bx + (b.w() - tw) / 2, by + (b.h() - 8) / 2,
                    ((int) (e * 255) << 24) | 0xFFFFFF, true);
        }

        String user = Minecraft.getInstance().getUser().getName();
        g.drawString(this.font, "Denezo Client  ·  v0.4.0  ·  Minecraft 1.21.11  ·  " + user, 8, this.height - 12, 0xCCFFFFFF, true);
        g.drawCenteredString(this.font, "Bu mod Denezo tarafından yapılmıştır.", this.width / 2, this.height - 24, 0x99FFFFFF);

        super.render(g, mouseX, mouseY, delta);
    }
}
