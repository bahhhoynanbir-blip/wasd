package com.denezo.client.mixin;

import com.denezo.client.Cfg;
import com.denezo.client.PauseGlass;
import com.denezo.client.TitleMenu;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.PauseScreen;
import net.minecraft.client.gui.screens.Screen;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** ESC menüsünün arka planı Denezo resmi olur; şeffaflık Cfg.pauseAlpha ile ayarlanır (hedef bulunamazsa sessizce atlanır). */
@Mixin(Screen.class)
public abstract class PauseBackgroundMixin {
    private static boolean denezo$active(Screen s) {
        return Cfg.pauseWallpaper && s instanceof PauseScreen && TitleMenu.photoReady();
    }

    /** %100: vanilla arka planı tamamen yerine geçer. */
    @Inject(method = "renderBackground", at = @At("HEAD"), cancellable = true, require = 0)
    private void denezo$wallpaper(GuiGraphics g, int mouseX, int mouseY, float delta, CallbackInfo ci) {
        Screen self = (Screen) (Object) this;
        if (!denezo$active(self) || Cfg.pauseAlpha < 100) return;
        TitleMenu.drawPhoto(g, self.width, self.height, mouseX, mouseY, System.nanoTime() / 1e9);
        float e = PauseGlass.progress();
        if (e < 1f) g.fill(0, 0, self.width, self.height, ((int) ((1f - e) * 200) << 24));
        ci.cancel();
    }

    /** %0-99: vanilla (bulanık dünya) çizilir, üstüne resim yarı saydam biner. */
    @Inject(method = "renderBackground", at = @At("RETURN"), require = 0)
    private void denezo$wallpaperTranslucent(GuiGraphics g, int mouseX, int mouseY, float delta, CallbackInfo ci) {
        Screen self = (Screen) (Object) this;
        if (!denezo$active(self) || Cfg.pauseAlpha >= 100 || Cfg.pauseAlpha <= 0) return;
        float e = PauseGlass.progress();
        int a = Math.round(255f * Cfg.pauseAlpha / 100f * e);
        if (a > 0) TitleMenu.drawPhoto(g, self.width, self.height, mouseX, mouseY, System.nanoTime() / 1e9, a);
    }
}
