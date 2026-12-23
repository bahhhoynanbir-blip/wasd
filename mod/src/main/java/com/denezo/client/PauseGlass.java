package com.denezo.client;

import java.util.List;

import net.fabricmc.fabric.api.client.screen.v1.ScreenEvents;
import net.fabricmc.fabric.api.client.screen.v1.Screens;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.screens.PauseScreen;
import net.minecraft.client.gui.screens.Screen;

/**
 * ESC menüsü: vanilla butonların kendisi görünmez yapılır (tıklama aynen çalışır), yerine yarı saydam cam butonlar çizilir.
 * Menü açılırken butonlar soldan kayarak belirir.
 */
public final class PauseGlass {
    private static long openedAt = System.nanoTime();

    private PauseGlass() {}

    public static void register() {
        ScreenEvents.AFTER_INIT.register((client, screen, w, h) -> {
            if (!(screen instanceof PauseScreen)) return;
            openedAt = System.nanoTime();
            ScreenEvents.beforeRender(screen).register((s, g, mx, my, delta) -> hideVanilla(s));
            ScreenEvents.afterRender(screen).register((s, g, mx, my, delta) -> draw(s, g, mx, my));
        });
    }

    /** 0..1: menünün açılış ilerlemesi (arka plan solması için). */
    public static float progress() {
        return Math.min(1f, (System.nanoTime() - openedAt) / 350_000_000f);
    }

    private static boolean isTextButton(AbstractWidget w) {
        return w.visible && !w.getMessage().getString().isEmpty();
    }

    private static void hideVanilla(Screen s) {
        for (AbstractWidget w : Screens.getButtons(s)) {
            if (isTextButton(w)) w.setAlpha(0f);
        }
    }

    private static float ease(float t) {
        t = Math.max(0f, Math.min(1f, t));
        float u = 1f - t;
        return 1f - u * u * u;
    }

    private static void draw(Screen s, GuiGraphics g, int mx, int my) {
        Minecraft mc = Minecraft.getInstance();
        double since = (System.nanoTime() - openedAt) / 1e9;
        List<AbstractWidget> list = Screens.getButtons(s);
        int idx = 0;
        for (AbstractWidget w : list) {
            if (!isTextButton(w)) continue;
            float e = ease((float) ((since - idx * 0.045) / 0.28));
            idx++;
            if (e <= 0f) continue;
            boolean hot = w.isHoveredOrFocused() && w.active;
            int x = w.getX() + (int) ((1f - e) * -26f), y = w.getY(), bw = w.getWidth(), bh = w.getHeight();
            int a = (int) (e * ((w.active ? 92 : 50) + (hot ? 70 : 0)));
            Ui.rr(g, x, y, bw, bh, 5, (a << 24) | (Ui.mix(0x7A7A8C, 0xB8B0D8, hot ? 1f : 0f) & 0xFFFFFF));
            g.fill(x + 5, y + 1, x + bw - 5, y + 2, ((int) (e * (hot ? 140 : 60)) << 24) | 0xFFFFFF);
            int tw = mc.font.width(w.getMessage());
            int col = ((int) (e * 255) << 24) | (w.active ? 0xFFFFFF : 0x9A9AA8);
            g.drawString(mc.font, w.getMessage(), x + (bw - tw) / 2, y + (bh - 8) / 2, col, true);
        }
    }
}
