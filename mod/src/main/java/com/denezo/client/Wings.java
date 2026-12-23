package com.denezo.client;

import java.util.OptionalDouble;
import java.util.OptionalInt;

import com.mojang.blaze3d.buffers.GpuBuffer;
import com.mojang.blaze3d.buffers.GpuBufferSlice;
import com.mojang.blaze3d.pipeline.RenderPipeline;
import com.mojang.blaze3d.pipeline.RenderTarget;
import com.mojang.blaze3d.platform.DepthTestFunction;
import com.mojang.blaze3d.systems.CommandEncoder;
import com.mojang.blaze3d.systems.RenderPass;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.vertex.BufferBuilder;
import com.mojang.blaze3d.vertex.ByteBufferBuilder;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.MeshData;
import com.mojang.blaze3d.vertex.VertexFormat;
import net.fabricmc.fabric.api.client.rendering.v1.world.WorldRenderContext;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.client.renderer.MappableRingBuffer;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.resources.Identifier;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix4f;
import org.joml.Matrix4fc;
import org.joml.Vector3f;
import org.joml.Vector4f;
import org.lwjgl.system.MemoryUtil;

/**
 * Şeytan kanatları (kozmetik): oyuncunun sırtında siyah, uçları kızıl tüylerden iki kanat ve kırmızı hale.
 * Kendi basit pipeline'ını kullanır (renkli dörtgenler), vanilla modellere dokunmaz. Yalnızca kendi karakterinde, üçüncü kişi bakışında görünür.
 */
public final class Wings {
    private static final RenderPipeline PIPE = RenderPipelines.register(
            RenderPipeline.builder(RenderPipelines.DEBUG_FILLED_SNIPPET)
                    .withLocation(Identifier.fromNamespaceAndPath(DenezoClient.MOD_ID, "pipeline/wings"))
                    .withVertexFormat(DefaultVertexFormat.POSITION_COLOR, VertexFormat.Mode.QUADS)
                    .withCull(false)
                    .withDepthWrite(false)
                    .withDepthTestFunction(DepthTestFunction.LEQUAL_DEPTH_TEST)
                    .build());

    private static final ByteBufferBuilder ALLOCATOR = new ByteBufferBuilder(1 << 16);
    private static MappableRingBuffer ring;
    private static final Vector4f COLOR_MODULATOR = new Vector4f(1f, 1f, 1f, 1f);
    private static final Vector3f MODEL_OFFSET = new Vector3f();
    private static final Matrix4f TEXTURE_MATRIX = new Matrix4f();

    private static final int FEATHERS = 9;

    private Wings() {}

    public static void render(WorldRenderContext context) {
        boolean wingsOn = Cfg.wings && Profile.owns(ShopScreen.WINGS);   // kanatlar D Mağaza'dan alınır
        if (!wingsOn && !Cfg.halo) return;
        Minecraft mc = Minecraft.getInstance();
        LocalPlayer p = mc.player;
        if (p == null || mc.level == null || p.isInvisible() || p.isSpectator()) return;
        if (mc.options.getCameraType().isFirstPerson()) return;

        float pt = mc.getDeltaTracker().getGameTimeDeltaPartialTick(false);
        Vec3 cam = context.worldState().cameraRenderState.pos;
        Matrix4fc pose = context.matrices().last().pose();

        double px = Mth.lerp(pt, p.xo, p.getX()), py = Mth.lerp(pt, p.yo, p.getY()), pz = Mth.lerp(pt, p.zo, p.getZ());
        float yaw = Mth.rotLerp(pt, p.yBodyRotO, p.yBodyRot) * Mth.DEG_TO_RAD;
        float fx = -Mth.sin(yaw), fz = Mth.cos(yaw);          // ileri
        float rx = -Mth.cos(yaw), rz = -Mth.sin(yaw);         // oyuncunun sağı
        double t = System.nanoTime() / 1e9;

        BufferBuilder b = new BufferBuilder(ALLOCATOR, PIPE.getVertexFormatMode(), PIPE.getVertexFormat());
        boolean sneak = p.isCrouching();
        float baseY = (float) (py - cam.y) + (sneak ? 1.15f : 1.38f);
        float ox = (float) (px - cam.x) - fx * (sneak ? 0.34f : 0.22f);
        float oz = (float) (pz - cam.z) - fz * (sneak ? 0.34f : 0.22f);

        if (wingsOn) {
            float size = 1.25f * Cfg.wingSize / 100f;
            float flapAmp = 0.40f * Cfg.wingFlap / 100f;
            float flap = (float) Math.sin(t * 2.4) * flapAmp;
            if (sneak) flap = flap * 0.4f + 0.25f;
            for (int side = -1; side <= 1; side += 2) {
                wing(pose, b, ox + rx * side * 0.14f, baseY, oz + rz * side * 0.14f, rx * side, rz * side, fx, fz, size, flap, 0);
                wing(pose, b, ox + rx * side * 0.14f, baseY - 0.04f, oz + rz * side * 0.14f, rx * side, rz * side, fx, fz, size * 0.78f, flap * 1.15f, 1);
            }
        }
        if (Cfg.halo) {
            float cx = (float) (px - cam.x), cy = (float) (py - cam.y) + (sneak ? 2.25f : 2.52f), cz = (float) (pz - cam.z);
            float bob = (float) Math.sin(t * 1.8) * 0.03f;
            ring(pose, b, cx, cy + bob, cz, 0.30f, 0.37f, 28);
        }

        MeshData mesh = b.build();
        if (mesh == null) return;
        ring = draw(mesh, ring);
    }

    /** Bir kanat: omuzdan yelpaze gibi açılan tüyler. (dx,dz) kanadın dışa baktığı yatay yön, (fx,fz) ileri. */
    private static void wing(Matrix4fc m, BufferBuilder b, float x, float y, float z, float dx, float dz,
                             float fx, float fz, float size, float flap, int layer) {
        for (int i = 0; i < FEATHERS; i++) {
            float t = i / (float) (FEATHERS - 1);
            float elev = Mth.lerp(t, 1.25f, -0.55f) + flap;               // yukarıdan aşağıya
            float len = size * (0.55f + 0.85f * Mth.sin(Mth.PI * (0.15f + 0.8f * t)));
            float out = Mth.cos(elev), up = Mth.sin(elev), back = -0.30f - 0.18f * t;
            float vx = dx * out + fx * back, vy = up, vz = dz * out + fz * back;
            float n = Mth.sqrt(vx * vx + vy * vy + vz * vz);
            vx /= n; vy /= n; vz /= n;
            // tüyün genişliği: yönün ve ileri eksenin çarpımına dik
            float wx = vy * fz, wy = vz * fx - vx * fz, wz = -vy * fx;
            float wn = Mth.sqrt(wx * wx + wy * wy + wz * wz);
            if (wn < 1e-4f) continue;
            float wd = (0.085f + 0.03f * Mth.sin(Mth.PI * t)) * size / wn;
            wx *= wd; wy *= wd; wz *= wd;
            float tx = x + vx * len, ty = y + vy * len, tz = z + vz * len;
            float mx = x + vx * len * 0.45f, my = y + vy * len * 0.45f, mz = z + vz * len * 0.45f;
            int root = layer == 0 ? 0xFF08080C : 0xFF16121C;
            int mid = layer == 0 ? 0xFF14101A : 0xFF241A28;
            int tip = layer == 0 ? 0xFF5A0F1E : 0xFF6E1626;
            // tüy = elmas (kök, sağ-orta, uç, sol-orta); köken koyu, uca doğru kızıl
            quad(m, b, x, y, z, root, mx + wx, my + wy, mz + wz, mid, tx, ty, tz, tip, mx - wx, my - wy, mz - wz, mid);
        }
    }

    private static void quad(Matrix4fc m, BufferBuilder b,
                             float x0, float y0, float z0, int c0, float x1, float y1, float z1, int c1,
                             float x2, float y2, float z2, int c2, float x3, float y3, float z3, int c3) {
        vtx(m, b, x0, y0, z0, c0); vtx(m, b, x1, y1, z1, c1); vtx(m, b, x2, y2, z2, c2); vtx(m, b, x3, y3, z3, c3);
    }

    private static void vtx(Matrix4fc m, BufferBuilder b, float x, float y, float z, int argb) {
        b.addVertex(m, x, y, z).setColor((argb >> 16) & 0xFF, (argb >> 8) & 0xFF, argb & 0xFF, (argb >>> 24) & 0xFF);
    }

    /** Yatay halka (hale). */
    private static void ring(Matrix4fc m, BufferBuilder b, float cx, float cy, float cz, float r0, float r1, int seg) {
        int col = 0xFFE0243A;
        for (int i = 0; i < seg; i++) {
            float a0 = Mth.TWO_PI * i / seg, a1 = Mth.TWO_PI * (i + 1) / seg;
            float c0 = Mth.cos(a0), s0 = Mth.sin(a0), c1 = Mth.cos(a1), s1 = Mth.sin(a1);
            quad(m, b, cx + c0 * r0, cy, cz + s0 * r0, col, cx + c0 * r1, cy, cz + s0 * r1, col,
                    cx + c1 * r1, cy, cz + s1 * r1, col, cx + c1 * r0, cy, cz + s1 * r0, col);
        }
    }

    private static MappableRingBuffer draw(MeshData mesh, MappableRingBuffer r) {
        MeshData.DrawState state = mesh.drawState();
        int size = mesh.vertexBuffer().remaining();
        if (r == null || r.size() < size) {
            if (r != null) r.close();
            r = new MappableRingBuffer(() -> "denezoclient vertices", GpuBuffer.USAGE_VERTEX | GpuBuffer.USAGE_MAP_WRITE, size);
        }
        CommandEncoder encoder = RenderSystem.getDevice().createCommandEncoder();
        try (GpuBuffer.MappedView view = encoder.mapBuffer(r.currentBuffer().slice(0, size), false, true)) {
            MemoryUtil.memCopy(mesh.vertexBuffer(), view.data());
        }
        RenderSystem.AutoStorageIndexBuffer seq = RenderSystem.getSequentialBuffer(VertexFormat.Mode.QUADS);
        GpuBuffer indices = seq.getBuffer(state.indexCount());
        GpuBufferSlice transforms = RenderSystem.getDynamicUniforms().writeTransform(
                RenderSystem.getModelViewMatrix(), COLOR_MODULATOR, MODEL_OFFSET, TEXTURE_MATRIX);
        RenderTarget target = Minecraft.getInstance().getMainRenderTarget();
        try (RenderPass pass = encoder.createRenderPass(() -> "denezoclient wings",
                target.getColorTextureView(), OptionalInt.empty(),
                target.getDepthTextureView(), OptionalDouble.empty())) {
            pass.setPipeline(PIPE);
            RenderSystem.bindDefaultUniforms(pass);
            pass.setUniform("DynamicTransforms", transforms);
            pass.setVertexBuffer(0, r.currentBuffer());
            pass.setIndexBuffer(indices, seq.type());
            pass.drawIndexed(0, 0, state.indexCount(), 1);
        }
        mesh.close();
        r.rotate();
        return r;
    }

    public static void close() {
        ALLOCATOR.close();
        if (ring != null) { ring.close(); ring = null; }
    }
}
