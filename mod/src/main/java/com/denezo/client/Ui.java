package com.denezo.client;

import net.minecraft.client.gui.GuiGraphics;

/** Küçük çizim yardımcıları. */
final class Ui {
    private Ui() {}

    static int mix(int a, int b, float k) {
        k = Math.max(0f, Math.min(1f, k));
        int al = (int) (((a >>> 24) & 0xFF) * (1 - k) + ((b >>> 24) & 0xFF) * k);
        int r = (int) (((a >> 16) & 0xFF) * (1 - k) + ((b >> 16) & 0xFF) * k);
        int g = (int) (((a >> 8) & 0xFF) * (1 - k) + ((b >> 8) & 0xFF) * k);
        int bl = (int) ((a & 0xFF) * (1 - k) + (b & 0xFF) * k);
        return (al << 24) | (r << 16) | (g << 8) | bl;
    }

    /** Köşeleri yuvarlatılmış dolu dikdörtgen. */
    static void rr(GuiGraphics g, int x, int y, int w, int h, int r, int color) {
        r = Math.max(0, Math.min(r, Math.min(w, h) / 2));
        if (r == 0) { g.fill(x, y, x + w, y + h, color); return; }
        g.fill(x, y + r, x + w, y + h - r, color);
        for (int i = 0; i < r; i++) {
            double dy = r - i - 0.5;
            int inset = r - (int) Math.round(Math.sqrt(Math.max(0, r * r - dy * dy)));
            g.fill(x + inset, y + i, x + w - inset, y + i + 1, color);
            g.fill(x + inset, y + h - i - 1, x + w - inset, y + h - i, color);
        }
    }

    static boolean in(int mx, int my, int x, int y, int w, int h) {
        return mx >= x && mx < x + w && my >= y && my < y + h;
    }
}
