package com.denezo.client;

import com.mojang.blaze3d.platform.InputConstants;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientLifecycleEvents;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.fabricmc.fabric.api.client.rendering.v1.world.WorldRenderEvents;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import org.lwjgl.glfw.GLFW;

/** Denezo Client: Sağ Shift = modül listesi. Modüller: Şeytan Kanatları (kozmetik) ve Fullbright. */
public final class DenezoClient implements ClientModInitializer {
    public static final String MOD_ID = "denezoclient";

    private static KeyMapping menuKey;
    private static boolean nvApplied;

    @Override
    public void onInitializeClient() {
        Cfg.load();
        Profile.load();
        menuKey = KeyBindingHelper.registerKeyBinding(new KeyMapping(
                "key.denezoclient.menu", InputConstants.Type.KEYSYM, GLFW.GLFW_KEY_RIGHT_SHIFT, KeyMapping.Category.MISC));

        TitleMenu.register();
        PauseGlass.register();
        LagGuard.register();
        Extras.register();
        ClientTickEvents.END_CLIENT_TICK.register(DenezoClient::onTick);
        WorldRenderEvents.BEFORE_TRANSLUCENT.register(Wings::render);
        ClientLifecycleEvents.CLIENT_STOPPING.register(client -> {
            Cfg.save();
            Profile.flush();
            Wings.close();
        });
    }

    private static void onTick(Minecraft mc) {
        Extras.tick(mc);
        while (menuKey.consumeClick()) {
            if (mc.screen == null) mc.setScreen(new ModListScreen());
        }
        LocalPlayer p = mc.player;
        if (p != null) Profile.tick();
        if (p == null) {
            nvApplied = false;
            return;
        }
        // Fullbright: sadece istemcide gece görüşü efekti (sunucuya bildirilmez)
        if (Cfg.fullbright) {
            MobEffectInstance cur = p.getEffect(MobEffects.NIGHT_VISION);
            if (cur == null || cur.getDuration() < 600) {
                p.addEffect(new MobEffectInstance(MobEffects.NIGHT_VISION, 2400, 0, false, false, false));
            }
            nvApplied = true;
        } else if (nvApplied) {
            p.removeEffect(MobEffects.NIGHT_VISION);
            nvApplied = false;
        }
    }
}
