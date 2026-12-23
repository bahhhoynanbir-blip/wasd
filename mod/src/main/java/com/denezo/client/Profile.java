package com.denezo.client;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import net.fabricmc.loader.api.FabricLoader;

/**
 * D Point profili (launcher ile paylaşılan config/denezo-profile.json). İmza basit değişiklikleri yakalar;
 * istemci tarafı ekonomi gerçek güvenlik değildir. Saatte 400 D Point: tick başına 400/72000.
 */
public final class Profile {
    private static final String KEY = "denezo-profile-v1-k7Qx";
    public static final double PER_HOUR = 400.0;

    private static long dp;            // dosyadaki son bilinen bakiye
    private static Set<String> owned = new HashSet<>();
    private static boolean founder;
    private static double acc;         // kazanılan, henüz tam sayı olmayan kısım
    private static long pending;       // kazanılan ama dosyaya yazılmamış D Point
    private static int ticks;

    private Profile() {}

    private static Path file() { return FabricLoader.getInstance().getConfigDir().resolve("denezo-profile.json"); }

    private static String sign(long d, Set<String> o, boolean f) {
        try {
            List<String> l = new ArrayList<>(o);
            Collections.sort(l);
            String data = d + "|" + String.join(",", l) + "|" + (f ? 1 : 0);
            Mac m = Mac.getInstance("HmacSHA256");
            m.init(new SecretKeySpec(KEY.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            StringBuilder sb = new StringBuilder();
            for (byte x : m.doFinal(data.getBytes(StandardCharsets.UTF_8))) sb.append(String.format("%02x", x));
            return sb.toString();
        } catch (Exception e) { return ""; }
    }

    /** Dosyayı okur; imza bozuksa boş profil sayılır. */
    public static void load() {
        dp = 0; owned = new HashSet<>(); founder = false;
        try {
            Path f = file();
            if (!Files.exists(f)) return;
            JsonObject j = JsonParser.parseString(Files.readString(f)).getAsJsonObject();
            long d = Math.max(0, (long) Math.floor(j.get("dp").getAsDouble()));
            Set<String> o = new HashSet<>();
            JsonArray a = j.getAsJsonArray("owned");
            if (a != null) a.forEach(x -> o.add(x.getAsString()));
            boolean fo = j.has("founder") && j.get("founder").getAsBoolean();
            if (!sign(d, o, fo).equals(j.get("sig").getAsString())) return;
            dp = d; owned = o; founder = fo;
        } catch (Exception ignored) { }
    }

    private static void write() {
        try {
            JsonObject j = new JsonObject();
            j.addProperty("dp", dp);
            JsonArray a = new JsonArray();
            List<String> l = new ArrayList<>(owned);
            Collections.sort(l);
            l.forEach(a::add);
            j.add("owned", a);
            j.addProperty("founder", founder);
            j.addProperty("sig", sign(dp, owned, founder));
            Files.createDirectories(file().getParent());
            Files.writeString(file(), j.toString());
        } catch (Exception ignored) { }
    }

    /** Bekleyen kazancı dosyaya işler (launcher'dan eklenen D Point'i korur). */
    public static void flush() {
        load();
        dp += pending;
        pending = 0;
        write();
    }

    /** Dünyadayken her tick çağrılır. */
    public static void tick() {
        acc += PER_HOUR / 72000.0;
        if (acc >= 1.0) { long w = (long) acc; pending += w; acc -= w; }
        if (++ticks >= 1200) { ticks = 0; flush(); }   // dakikada bir
    }

    public static long dp() { return dp + pending; }
    public static boolean founder() { return founder; }
    public static boolean owns(String id) { return owned.contains(id); }

    /** Yeterli bakiye varsa düşer ve ürünü verir. */
    public static boolean buy(String id, long price) {
        flush();
        if (owned.contains(id) || dp < price) return false;
        dp -= price;
        owned.add(id);
        write();
        return true;
    }
}
