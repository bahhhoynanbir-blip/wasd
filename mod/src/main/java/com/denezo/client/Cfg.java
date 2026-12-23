package com.denezo.client;

import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;

import net.fabricmc.loader.api.FabricLoader;

/** Ayarlar: config/denezoclient.properties */
public final class Cfg {
    public static boolean wings = true, halo = true, fullbright = false, pauseWallpaper = true, lagGuard = true,
            infoHud = true, keyHud = false, autoSprint = false, zoom = true, wave = true;
    public static int wingSize = 100, wingFlap = 100, hairWave = 100, pauseAlpha = 100, zoomLevel = 300;

    private Cfg() {}

    private static Path file() {
        return FabricLoader.getInstance().getConfigDir().resolve("denezoclient.properties");
    }

    private static int clamp(int v, int lo, int hi) { return Math.max(lo, Math.min(hi, v)); }

    private static int geti(Properties p, String k, int d) {
        try { return Integer.parseInt(p.getProperty(k, Integer.toString(d)).trim()); } catch (Exception e) { return d; }
    }

    public static void load() {
        Path f = file();
        if (!Files.exists(f)) return;
        try (InputStream in = Files.newInputStream(f)) {
            Properties p = new Properties();
            p.load(in);
            wings = Boolean.parseBoolean(p.getProperty("wings", "true"));
            halo = Boolean.parseBoolean(p.getProperty("halo", "true"));
            fullbright = Boolean.parseBoolean(p.getProperty("fullbright", "false"));
            pauseWallpaper = Boolean.parseBoolean(p.getProperty("pauseWallpaper", "true"));
            lagGuard = Boolean.parseBoolean(p.getProperty("lagGuard", "true"));
            wingSize = clamp(geti(p, "wingSize", 100), 50, 200);
            wingFlap = clamp(geti(p, "wingFlap", 100), 0, 300);
            hairWave = clamp(geti(p, "hairWave", 100), 0, 200);
            infoHud = Boolean.parseBoolean(p.getProperty("infoHud", "true"));
            keyHud = Boolean.parseBoolean(p.getProperty("keyHud", "false"));
            autoSprint = Boolean.parseBoolean(p.getProperty("autoSprint", "false"));
            zoom = Boolean.parseBoolean(p.getProperty("zoom", "true"));
            wave = Boolean.parseBoolean(p.getProperty("wave", "true"));
            zoomLevel = clamp(geti(p, "zoomLevel", 300), 150, 600);
            pauseAlpha = clamp(geti(p, "pauseAlpha", 100), 0, 100);
        } catch (Exception ignored) { }
    }

    public static void save() {
        Properties p = new Properties();
        p.setProperty("wings", Boolean.toString(wings));
        p.setProperty("halo", Boolean.toString(halo));
        p.setProperty("fullbright", Boolean.toString(fullbright));
        p.setProperty("pauseWallpaper", Boolean.toString(pauseWallpaper));
        p.setProperty("lagGuard", Boolean.toString(lagGuard));
        p.setProperty("wingSize", Integer.toString(wingSize));
        p.setProperty("wingFlap", Integer.toString(wingFlap));
        p.setProperty("hairWave", Integer.toString(hairWave));
        p.setProperty("infoHud", Boolean.toString(infoHud));
        p.setProperty("keyHud", Boolean.toString(keyHud));
        p.setProperty("autoSprint", Boolean.toString(autoSprint));
        p.setProperty("zoom", Boolean.toString(zoom));
        p.setProperty("wave", Boolean.toString(wave));
        p.setProperty("zoomLevel", Integer.toString(zoomLevel));
        p.setProperty("pauseAlpha", Integer.toString(pauseAlpha));
        try (OutputStream out = Files.newOutputStream(file())) {
            p.store(out, "Denezo Client");
        } catch (Exception ignored) { }
    }
}
