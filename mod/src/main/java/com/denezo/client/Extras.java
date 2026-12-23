package com.denezo.client;

import com.mojang.blaze3d.platform.InputConstants;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.fabricmc.fabric.api.client.rendering.v1.HudRenderCallback;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.world.InteractionHand;
import org.lwjgl.glfw.GLFW;

/** Ek modüller: Bilgi HUD, Tuş göstergesi, Otomatik koşu, Yakınlaştırma (C). Hepsi sadece istemci tarafı. */
public final class Extras {
    private static KeyMapping zoomKey;
    private static boolean sprintForced;
    private static int savedFov = -1;
    private static int waveIn = 1200;

    private Extras() {}

    public static void register() {
        zoomKey = KeyBindingHelper.registerKeyBinding(new KeyMapping(
                "key.denezoclient.zoom", InputConstants.Type.KEYSYM, GLFW.GLFW_KEY_C, KeyMapping.Category.MISC));
        HudRenderCallback.EVENT.register(Extras::hud);
    }

    // ---------------------------------------------------------------- tick
    public static void tick(Minecraft mc) {
        LocalPlayer p = mc.player;
        if (p == null || mc.options == null) { savedFov = -1; sprintForced = false; return; }

        // El sallama: boştayken ara sıra kolunu sallar (45-90 sn); saldırı/kullanma tuşu basılıysa beklemeye devam eder
        if (Cfg.wave && mc.screen == null && --waveIn <= 0) {
            if (!mc.options.keyAttack.isDown() && !mc.options.keyUse.isDown() && !p.isUsingItem()) {
                p.swing(InteractionHand.MAIN_HAND);
                waveIn = 900 + (int) (Math.random() * 900);
            } else waveIn = 100;
        }

        // Otomatik koşu: ileri tuşuna basılıyken koş tuşunu basılı tutar
        if (Cfg.autoSprint && mc.screen == null) {
            if (mc.options.keyUp.isDown() && !p.isShiftKeyDown()) {
                mc.options.keySprint.setDown(true);
                sprintForced = true;
            } else if (sprintForced) {
                mc.options.keySprint.setDown(false);
                sprintForced = false;
            }
        } else if (sprintForced) {
            mc.options.keySprint.setDown(false);
            sprintForced = false;
        }

        // Yakınlaştırma: C basılıyken FOV düşer, bırakınca eski değere döner
        boolean zoom = Cfg.zoom && zoomKey.isDown() && mc.screen == null;
        if (zoom) {
            if (savedFov < 0) savedFov = mc.options.fov().get();
            int target = Math.max(30, Math.min(110, Math.round(savedFov / (Cfg.zoomLevel / 100f))));
            if (mc.options.fov().get() != target) mc.options.fov().set(target);
        } else if (savedFov >= 0) {
            mc.options.fov().set(savedFov);
            savedFov = -1;
        }
    }

    // ---------------------------------------------------------------- HUD
    private static void hud(GuiGraphics g, DeltaTracker dt) {
        Minecraft mc = Minecraft.getInstance();
        if (mc.player == null || mc.options == null || mc.options.hideGui) return;
        if (Profile.founder() || Cfg.infoHud) {
            int by = 6;
            if (Profile.founder()) {
                // Denezo logosu (mor "D" kutusu) + "D kurucu"
                g.fill(7, by, 21, by + 14, 0xFF9D5CFF);
                g.drawString(mc.font, "D", 12, by + 3, 0xFFFFFFFF, false);
                g.drawString(mc.font, "D kurucu", 25, by + 3, 0xFFE6C9FF, true);
            }
            g.drawString(mc.font, Profile.dp() + " D", Profile.founder() ? 70 : 7, by + 3, 0xFFD9A8FF, true);
        }
        if (Cfg.infoHud) {
            LocalPlayer p = mc.player;
            String dir = switch (((int) Math.floor((p.getYRot() % 360 + 360) % 360 / 90.0 + 0.5)) % 4) {
                case 0 -> "G"; case 1 -> "B"; case 2 -> "K"; default -> "D";
            };
            String[] lines = {
                    mc.getFps() + " FPS",
                    String.format("XYZ %.0f %.0f %.0f", p.getX(), p.getY(), p.getZ()),
                    "Yön " + dir
            };
            int y = 24;
            for (String s : lines) {
                int w = mc.font.width(s);
                g.fill(4, y - 2, 4 + w + 6, y + 10, 0x66000000);
                g.drawString(mc.font, s, 7, y, 0xFFE9D8FF, true);
                y += 13;
            }
        }
        if (Cfg.keyHud) {
            int sw = g.guiWidth(), sh = g.guiHeight();
            int bx = sw - 70, by = sh - 70;
            key(g, mc, bx + 22, by, 20, "W", mc.options.keyUp.isDown());
            key(g, mc, bx, by + 22, 20, "A", mc.options.keyLeft.isDown());
            key(g, mc, bx + 22, by + 22, 20, "S", mc.options.keyDown.isDown());
            key(g, mc, bx + 44, by + 22, 20, "D", mc.options.keyRight.isDown());
            key(g, mc, bx, by + 44, 64, "BOŞLUK", mc.options.keyJump.isDown());
        }
    }

    private static void key(GuiGraphics g, Minecraft mc, int x, int y, int w, String s, boolean down) {
        g.fill(x, y, x + w, y + 20, down ? 0xCC9D5CFF : 0x66000000);
        int tw = mc.font.width(s);
        g.drawString(mc.font, s, x + (w - tw) / 2, y + 6, down ? 0xFFFFFFFF : 0xFFCCBBEE, false);
    }
}
