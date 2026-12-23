package com.denezo.client.mixin;

import com.denezo.client.GalleryScreen;
import com.denezo.client.ShopScreen;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.PauseScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** ESC menüsüne alt sıra: Ekran Görüntüleri ve D Mağaza (hedef bulunamazsa sessizce atlanır). */
@Mixin(PauseScreen.class)
public abstract class PauseButtonsMixin extends Screen {
    protected PauseButtonsMixin(Component title) { super(title); }

    @Inject(method = "init", at = @At("RETURN"), require = 0)
    private void denezo$extra(CallbackInfo ci) {
        int y = this.height - 28, cx = this.width / 2;
        this.addRenderableWidget(Button.builder(Component.literal("Ekran Görüntüleri"),
                b -> Minecraft.getInstance().setScreen(new GalleryScreen(this))).bounds(cx - 154, y, 150, 20).build());
        this.addRenderableWidget(Button.builder(Component.literal("D Mağaza"),
                b -> Minecraft.getInstance().setScreen(new ShopScreen(this))).bounds(cx + 4, y, 150, 20).build());
    }
}
