package com.denezo.client;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;

/** Ekran görüntüleri deposu: liste, aç, sil, klasörü aç. (Önizleme resmi yok; dosya görüntüleyicide açılır.) */
public final class GalleryScreen extends Screen {
    private static final int PER_PAGE = 8;
    private final Screen parent;
    private final List<File> files = new ArrayList<>();
    private int page;
    private String confirm = "";

    public GalleryScreen(Screen parent) {
        super(Component.literal("Ekran Görüntüleri"));
        this.parent = parent;
    }

    private static File dir() { return new File(Minecraft.getInstance().gameDirectory, "screenshots"); }

    private static void open(File f) {
        try {
            String os = System.getProperty("os.name", "").toLowerCase();
            String[] cmd = os.contains("win") ? new String[]{"explorer.exe", f.getAbsolutePath()}
                    : os.contains("mac") ? new String[]{"open", f.getAbsolutePath()} : new String[]{"xdg-open", f.getAbsolutePath()};
            new ProcessBuilder(cmd).start();
        } catch (IOException ignored) { }
    }

    @Override
    protected void init() {
        files.clear();
        File[] all = dir().listFiles((d, n) -> n.toLowerCase().endsWith(".png"));
        if (all != null) {
            java.util.Arrays.sort(all, (a, b) -> Long.compare(b.lastModified(), a.lastModified()));
            files.addAll(java.util.Arrays.asList(all));
        }
        int pages = Math.max(1, (files.size() + PER_PAGE - 1) / PER_PAGE);
        page = Math.min(page, pages - 1);
        int cx = this.width / 2, x = cx - 150, y = 50;
        for (int i = page * PER_PAGE; i < Math.min(files.size(), (page + 1) * PER_PAGE); i++) {
            File f = files.get(i);
            addRenderableWidget(Button.builder(Component.literal("Aç"), b -> open(f)).bounds(x + 200, y, 44, 18).build());
            boolean sure = f.getName().equals(confirm);
            addRenderableWidget(Button.builder(Component.literal(sure ? "Emin?" : "Sil"), b -> {
                if (sure) {
                    try { Files.delete(Path.of(f.getPath())); } catch (IOException ignored) { }
                    confirm = "";
                } else confirm = f.getName();
                rebuildWidgets();
            }).bounds(x + 248, y, 52, 18).build());
            y += 22;
        }
        int by = this.height - 30;
        addRenderableWidget(Button.builder(Component.literal("<"), b -> { page = Math.max(0, page - 1); confirm = ""; rebuildWidgets(); }).bounds(cx - 150, by, 24, 20).build());
        addRenderableWidget(Button.builder(Component.literal(">"), b -> { page = Math.min(pages - 1, page + 1); confirm = ""; rebuildWidgets(); }).bounds(cx - 122, by, 24, 20).build());
        addRenderableWidget(Button.builder(Component.literal("Klasörü aç"), b -> open(dir())).bounds(cx - 90, by, 100, 20).build());
        addRenderableWidget(Button.builder(Component.literal("Geri"), b -> onClose()).bounds(cx + 18, by, 60, 20).build());
    }

    @Override
    public void onClose() { this.minecraft.setScreen(parent); }

    @Override
    public boolean isPauseScreen() { return false; }

    @Override
    public void render(GuiGraphics g, int mx, int my, float delta) {
        g.fill(0, 0, this.width, this.height, 0xC0000000);
        int cx = this.width / 2, x = cx - 150, y = 50;
        g.drawCenteredString(this.font, "EKRAN GÖRÜNTÜLERİ  (" + files.size() + ")", cx, 24, 0xFFFFFFFF);
        if (files.isEmpty()) g.drawCenteredString(this.font, "Henüz ekran görüntüsü yok. F2 ile al.", cx, 70, 0xFF9A93B5);
        SimpleDateFormat fmt = new SimpleDateFormat("dd.MM.yyyy HH:mm");
        for (int i = page * PER_PAGE; i < Math.min(files.size(), (page + 1) * PER_PAGE); i++) {
            File f = files.get(i);
            g.drawString(this.font, fmt.format(new Date(f.lastModified())) + "  ·  " + (f.length() / 1024) + " KB", x, y + 5, 0xFFE4E0F4, false);
            y += 22;
        }
        super.render(g, mx, my, delta);
    }
}
