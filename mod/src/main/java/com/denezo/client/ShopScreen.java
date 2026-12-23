package com.denezo.client;

import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;

/** D Point mağazası. Şimdilik tek ürün: Şeytan Kanatları (1500 D, sınırlı seri). */
public final class ShopScreen extends Screen {
    public static final String WINGS = "wings";
    public static final long WINGS_PRICE = 1500;
    private final Screen parent;
    private String msg = "";

    public ShopScreen(Screen parent) {
        super(Component.literal("D Point Mağazası"));
        this.parent = parent;
    }

    @Override
    protected void init() {
        Profile.load();
        int cx = this.width / 2, y = this.height / 2 + 10;
        boolean has = Profile.owns(WINGS);
        Button buy = Button.builder(Component.literal(has ? "Sahipsin" : "Satın al  ·  1500 D"), b -> {
            if (Profile.buy(WINGS, WINGS_PRICE)) msg = "Satın alındı! Kanatlar artık açılabilir.";
            else msg = "Yetersiz D Point.";
            rebuildWidgets();
        }).bounds(cx - 90, y, 180, 20).build();
        buy.active = !has;
        addRenderableWidget(buy);
        addRenderableWidget(Button.builder(Component.literal("Geri"), b -> onClose()).bounds(cx - 50, y + 30, 100, 20).build());
    }

    @Override
    public void onClose() { this.minecraft.setScreen(parent); }

    @Override
    public boolean isPauseScreen() { return false; }

    @Override
    public void render(GuiGraphics g, int mx, int my, float delta) {
        g.fill(0, 0, this.width, this.height, 0xB0000000);
        int cx = this.width / 2, top = this.height / 2 - 70;
        Ui.rr(g, cx - 130, top, 260, 150, 10, 0xEE16121F);
        g.drawCenteredString(this.font, "D POINT MAĞAZASI", cx, top + 10, 0xFFFFFFFF);
        g.drawCenteredString(this.font, Profile.dp() + " D", cx, top + 24, 0xFFD9A8FF);
        g.drawCenteredString(this.font, "Şeytan Kanatları", cx, top + 48, 0xFFFFFFFF);
        g.drawCenteredString(this.font, "SINIRLI SERİ · 3 adet", cx, top + 60, 0xFFE0243A);
        g.drawCenteredString(this.font, "Sırtında siyah kanatlar (üçüncü kişi bakışı)", cx, top + 72, 0xFF9A93B5);
        g.drawCenteredString(this.font, "Saatte 400 D kazanırsın (oyundayken)", cx, top + 84, 0xFF9A93B5);
        if (!msg.isEmpty()) g.drawCenteredString(this.font, msg, cx, top + 96, 0xFFB07CFF);
        super.render(g, mx, my, delta);
    }
}
