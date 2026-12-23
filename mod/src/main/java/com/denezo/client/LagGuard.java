package com.denezo.client;

import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.minecraft.client.Minecraft;
import net.minecraft.server.level.ParticleStatus;
import net.minecraft.network.chat.Component;

/**
 * Kasma koruması: FPS 5 saniye boyunca 30'un altında kalırsa oyunu kasan ayarları adım adım kısar
 * (çizim mesafesi, parçacıklar, uzak varlıklar). Ayarlar dosyaya yazılmaz; oyunu kapatınca eski haline döner.
 */
public final class LagGuard {
    private static int ticks, low, step;
    private static boolean wasInWorld;

    private LagGuard() {}

    public static void register() {
        ClientTickEvents.END_CLIENT_TICK.register(LagGuard::tick);
    }

    private static void tick(Minecraft mc) {
        if (!Cfg.lagGuard || mc.level == null || mc.player == null) {
            if (wasInWorld) { wasInWorld = false; ticks = low = step = 0; }
            return;
        }
        wasInWorld = true;
        if (mc.isPaused() || ++ticks < 20) return;
        ticks = 0;
        if (mc.getFps() < 30) low++; else low = 0;
        if (low < 5) return;
        low = 0;
        String what = shrink(mc);
        if (what != null) mc.player.displayClientMessage(Component.literal("Kasma koruması: " + what), true);
    }

    private static String shrink(Minecraft mc) {
        for (int guard = 0; guard < 4; guard++) {
            switch (step) {
                case 0 -> {
                    int rd = mc.options.renderDistance().get();
                    if (rd > 6) { mc.options.renderDistance().set(Math.max(6, rd - 2)); return "çizim mesafesi " + Math.max(6, rd - 2); }
                    step++;
                }
                case 1 -> {
                    step++;
                    if (mc.options.particles().get() != ParticleStatus.MINIMAL) { mc.options.particles().set(ParticleStatus.MINIMAL); return "parçacıklar en aza indirildi"; }
                }
                case 2 -> {
                    step++;
                    if (mc.options.entityDistanceScaling().get() > 0.5) { mc.options.entityDistanceScaling().set(0.5); return "uzak varlıklar kısıldı"; }
                }
                default -> { step = 0; return null; }
            }
        }
        return null;
    }
}
