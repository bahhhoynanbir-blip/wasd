package com.denezo.client;

import java.util.ArrayList;
import java.util.List;
import java.util.function.BooleanSupplier;
import java.util.function.Supplier;

import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;

/** Sağ Shift ile açılan modül listesi. Şimdilik 2 modül: Şeytan Kanatları (Kozmetik) ve Fullbright. */
public final class ModListScreen extends Screen {
    private static final int ACC = 0xFFB07CFF;

    private enum Kind { MODULE, SUBTOGGLE, STEPPER, HEADER, ACTION }

    private record Row(Kind kind, String label, String desc, BooleanSupplier on, Runnable toggle,
                       Supplier<String> value, Runnable dec, Runnable inc) {}

    private final List<Row> rows = new ArrayList<>();
    private final List<int[]> rects = new ArrayList<>();   // {x, y, w, h}
    private int px, py, pw, ph;

    public ModListScreen() {
        super(Component.literal("Denezo Modülleri"));
    }

    private void hit(int x, int y, int w, int h, Runnable run) {
        addWidget(Button.builder(Component.empty(), b -> run.run()).bounds(x, y, w, h).build());
    }

    private static int step(int v, int d, int lo, int hi, int s) { return Math.max(lo, Math.min(hi, v + d * s)); }

    private int scroll, maxScroll;

    @Override
    public boolean mouseScrolled(double mx, double my, double sx, double sy) {
        if (maxScroll <= 0) return false;
        int ns = Math.max(0, Math.min(maxScroll, scroll - (int) Math.signum(sy) * 24));
        if (ns != scroll) { scroll = ns; rebuildWidgets(); }
        return true;
    }

    @Override
    protected void init() {
        rows.clear();
        rects.clear();
        rows.add(new Row(Kind.HEADER, "KOZMETİK", null, null, null, null, null, null));
        rows.add(new Row(Kind.MODULE, "Şeytan Kanatları", "Mağazadan alınır (1500 D). Siyah kanatlar + kırmızı hale",
                () -> Cfg.wings, () -> { Cfg.wings = !Cfg.wings; Cfg.save(); }, null, null, null));
        rows.add(new Row(Kind.STEPPER, "Kanat boyutu", null, null, null, () -> "%" + Cfg.wingSize,
                () -> { Cfg.wingSize = step(Cfg.wingSize, -1, 50, 200, 10); Cfg.save(); },
                () -> { Cfg.wingSize = step(Cfg.wingSize, 1, 50, 200, 10); Cfg.save(); }));
        rows.add(new Row(Kind.STEPPER, "Kanat çırpma", null, null, null, () -> "%" + Cfg.wingFlap,
                () -> { Cfg.wingFlap = step(Cfg.wingFlap, -1, 0, 300, 25); Cfg.save(); },
                () -> { Cfg.wingFlap = step(Cfg.wingFlap, 1, 0, 300, 25); Cfg.save(); }));
        rows.add(new Row(Kind.SUBTOGGLE, "Hale", null, () -> Cfg.halo, () -> { Cfg.halo = !Cfg.halo; Cfg.save(); }, null, null, null));
        rows.add(new Row(Kind.HEADER, "GÖRÜŞ", null, null, null, null, null, null));
        rows.add(new Row(Kind.MODULE, "Fullbright", "Karanlıkta her yer aydınlık görünür (sadece sende)",
                () -> Cfg.fullbright, () -> { Cfg.fullbright = !Cfg.fullbright; Cfg.save(); }, null, null, null));
        rows.add(new Row(Kind.HEADER, "ARAÇLAR", null, null, null, null, null, null));
        rows.add(new Row(Kind.MODULE, "Bilgi HUD", "Sol üstte FPS, koordinat ve yön",
                () -> Cfg.infoHud, () -> { Cfg.infoHud = !Cfg.infoHud; Cfg.save(); }, null, null, null));
        rows.add(new Row(Kind.MODULE, "Tuş göstergesi", "Sağ altta W A S D ve boşluk tuşları",
                () -> Cfg.keyHud, () -> { Cfg.keyHud = !Cfg.keyHud; Cfg.save(); }, null, null, null));
        rows.add(new Row(Kind.MODULE, "Otomatik koşu", "İleri giderken koşma tuşu kendiliğinden basılı",
                () -> Cfg.autoSprint, () -> { Cfg.autoSprint = !Cfg.autoSprint; Cfg.save(); }, null, null, null));
        rows.add(new Row(Kind.MODULE, "Yakınlaştırma (C)", "C tuşunu basılı tut: görüş yakınlaşır",
                () -> Cfg.zoom, () -> { Cfg.zoom = !Cfg.zoom; Cfg.save(); }, null, null, null));
        rows.add(new Row(Kind.STEPPER, "Yakınlaştırma gücü", null, null, null, () -> "x" + (Cfg.zoomLevel / 100f),
                () -> { Cfg.zoomLevel = step(Cfg.zoomLevel, -1, 150, 600, 50); Cfg.save(); },
                () -> { Cfg.zoomLevel = step(Cfg.zoomLevel, 1, 150, 600, 50); Cfg.save(); }));
        rows.add(new Row(Kind.MODULE, "El sallama", "Boştayken arada sırada kolunu sallar",
                () -> Cfg.wave, () -> { Cfg.wave = !Cfg.wave; Cfg.save(); }, null, null, null));
        rows.add(new Row(Kind.HEADER, "D POINT", null, null, null, null, null, null));
        rows.add(new Row(Kind.ACTION, "D Point Mağazası  (bakiye: " + Profile.dp() + " D)", null, null,
                () -> this.minecraft.setScreen(new ShopScreen(this)), null, null, null));
        rows.add(new Row(Kind.ACTION, "Ekran görüntüleri", null, null,
                () -> this.minecraft.setScreen(new GalleryScreen(this)), null, null, null));
        rows.add(new Row(Kind.HEADER, "OYUN", null, null, null, null, null, null));
        rows.add(new Row(Kind.SUBTOGGLE, "Kasma koruması (FPS düşünce ayarları kıs)", null, () -> Cfg.lagGuard,
                () -> { Cfg.lagGuard = !Cfg.lagGuard; Cfg.save(); }, null, null, null));
        rows.add(new Row(Kind.STEPPER, "ESC arka plan şeffaflığı", null, null, null, () -> "%" + Cfg.pauseAlpha,
                () -> { Cfg.pauseAlpha = step(Cfg.pauseAlpha, -1, 0, 100, 10); Cfg.save(); },
                () -> { Cfg.pauseAlpha = step(Cfg.pauseAlpha, 1, 0, 100, 10); Cfg.save(); }));
        rows.add(new Row(Kind.STEPPER, "Saç dalgası", null, null, null, () -> "%" + Cfg.hairWave,
                () -> { Cfg.hairWave = step(Cfg.hairWave, -1, 0, 200, 25); Cfg.save(); },
                () -> { Cfg.hairWave = step(Cfg.hairWave, 1, 0, 200, 25); Cfg.save(); }));
        rows.add(new Row(Kind.SUBTOGGLE, "ESC menüsünde resim", null, () -> Cfg.pauseWallpaper,
                () -> { Cfg.pauseWallpaper = !Cfg.pauseWallpaper; Cfg.save(); }, null, null, null));

        pw = 380;
        int total = 40;
        for (Row r : rows) total += heightOf(r);
        ph = Math.min(total + 14, this.height - 20);
        maxScroll = Math.max(0, total + 14 - ph);
        scroll = Math.min(scroll, maxScroll);
        px = (this.width - pw) / 2;
        py = Math.max(10, (this.height - ph) / 2);
        int y = py + 40 - scroll;
        int top = py + 36, bot = py + ph - 4;
        for (Row r : rows) {
            int h = heightOf(r);
            rects.add(new int[]{px + 10, y, pw - 20, h});
            boolean vis = y >= top && y + h - 2 <= bot;
            if (!vis) { y += h; continue; }
            if (r.kind() == Kind.MODULE || r.kind() == Kind.SUBTOGGLE || r.kind() == Kind.ACTION) hit(px + 10, y, pw - 20, h - 2, r.toggle());
            if (r.kind() == Kind.STEPPER) {
                hit(px + pw - 10 - 92, y, 28, h - 2, r.dec());
                hit(px + pw - 10 - 28, y, 28, h - 2, r.inc());
            }
            y += h;
        }
    }

    private static int heightOf(Row r) {
        return switch (r.kind()) {
            case HEADER -> 18;
            case MODULE -> 32;
            default -> 22;
        };
    }

    @Override
    public boolean isPauseScreen() { return false; }

    @Override
    public void renderBackground(GuiGraphics g, int mouseX, int mouseY, float delta) {
        g.fill(0, 0, this.width, this.height, 0x99000000);
    }

    @Override
    public void render(GuiGraphics g, int mouseX, int mouseY, float delta) {
        renderBackground(g, mouseX, mouseY, delta);
        Ui.rr(g, px, py, pw, ph, 10, 0xEE16121F);
        g.fill(px + 10, py + 32, px + pw - 10, py + 33, 0x33FFFFFF);
        g.drawString(this.font, "DENEZO CLIENT", px + 14, py + 12, 0xFFFFFFFF, true);
        String hint = maxScroll > 0 ? "Tekerlek: kaydır  ·  ESC: kapat" : "ESC: kapat";
        g.drawString(this.font, hint, px + pw - 14 - this.font.width(hint), py + 12, 0xFF9A93B5, false);

        g.enableScissor(px, py + 35, px + pw, py + ph - 3);
        for (int i = 0; i < rows.size(); i++) {
            Row r = rows.get(i);
            int[] c = rects.get(i);
            int x = c[0], y = c[1], w = c[2], h = c[3];
            boolean over = Ui.in(mouseX, mouseY, x, y, w, h - 2);
            switch (r.kind()) {
                case HEADER -> g.drawString(this.font, r.label(), x + 4, y + 7, 0xFF8E86B0, false);
                case MODULE -> {
                    Ui.rr(g, x, y, w, h - 2, 6, over ? 0x40FFFFFF : 0x22FFFFFF);
                    g.drawString(this.font, r.label(), x + 10, y + 6, 0xFFFFFFFF, true);
                    g.drawString(this.font, r.desc(), x + 10, y + 18, 0xFF9A93B5, false);
                    sw(g, x + w - 38, y + 9, r.on().getAsBoolean());
                }
                case SUBTOGGLE -> {
                    Ui.rr(g, x + 14, y, w - 14, h - 2, 5, over ? 0x30FFFFFF : 0x14FFFFFF);
                    g.drawString(this.font, r.label(), x + 24, y + 7, 0xFFE4E0F4, false);
                    sw(g, x + w - 38, y + 5, r.on().getAsBoolean());
                }
                case ACTION -> {
                    Ui.rr(g, x + 14, y, w - 14, h - 2, 5, over ? 0x40B07CFF : 0x14FFFFFF);
                    g.drawString(this.font, r.label(), x + 24, y + 7, 0xFFE4E0F4, false);
                    g.drawString(this.font, ">", x + w - 16, y + 7, ACC, false);
                }
                case STEPPER -> {
                    Ui.rr(g, x + 14, y, w - 14, h - 2, 5, 0x14FFFFFF);
                    g.drawString(this.font, r.label(), x + 24, y + 7, 0xFFE4E0F4, false);
                    int bx = x + w - 92;
                    boolean o1 = Ui.in(mouseX, mouseY, bx, y, 28, h - 2), o2 = Ui.in(mouseX, mouseY, x + w - 28, y, 28, h - 2);
                    Ui.rr(g, bx, y, 28, h - 2, 5, o1 ? 0x50FFFFFF : 0x28FFFFFF);
                    Ui.rr(g, x + w - 28, y, 28, h - 2, 5, o2 ? 0x50FFFFFF : 0x28FFFFFF);
                    g.drawCenteredString(this.font, "-", bx + 14, y + 7, 0xFFFFFFFF);
                    g.drawCenteredString(this.font, "+", x + w - 14, y + 7, 0xFFFFFFFF);
                    g.drawCenteredString(this.font, r.value().get(), bx + 28 + 18, y + 7, ACC);
                }
            }
        }
        g.disableScissor();
    }

    private void sw(GuiGraphics g, int x, int y, boolean on) {
        Ui.rr(g, x, y, 28, 14, 7, on ? ACC : 0xFF3A3548);
        int kx = on ? x + 15 : x + 1;
        Ui.rr(g, kx, y + 1, 12, 12, 6, 0xFFFFFFFF);
    }
}
