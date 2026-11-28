
import os, math, bmesh, bpy
exec(open(os.path.join(OUT, "helfer.py")).read())
neue_szene()
leder = mat("Sesselleder", srgb("#1b1f27"), 0.36, 0.0, clearcoat=0.35)
knopf = mat("Knopf", srgb("#0c0e12"), 0.3)
metall = mat("Sesselmetall", srgb("#b9bec6"), 0.18, 1.0)
schwarz = mat("Kunststoff", srgb("#101216"), 0.5)
def kissen(name, bw, bh, dick, bulge, nx, ny, rows, cols):
    bm = bmesh.new(); tufts = []
    for r in range(rows):
        off = 0.5 if r % 2 else 0.0; n = cols if r % 2 == 0 else cols - 1
        for c in range(n): tufts.append(((c + 1 + off) / (cols + 1), (r + 1) / (rows + 1)))
    def tiefe(u, v):
        d = bulge * (math.sin(math.pi*u) ** 0.35) * (math.sin(math.pi*v) ** 0.35)
        for (tu, tv) in tufts:
            dx = (u - tu) * bw; dy = (v - tv) * bh
            d -= 0.016 * math.exp(-(dx*dx + dy*dy) / (2 * 0.02**2))
        return d
    vf = []; vb = []
    for j in range(ny + 1):
        rf = []; rb = []
        for i in range(nx + 1):
            u = i / nx; v = j / ny; x = (u - 0.5) * bw; z = (v - 0.5) * bh
            e = min(u, 1-u, v, 1-v); ein = 0 if e > 0.07 else (0.07 - e) / 0.07
            rf.append(bm.verts.new((x, -(dick * 0.5 + tiefe(u, v)) + ein * ein * dick * 0.45, z)))
            rb.append(bm.verts.new((x, dick * 0.5 - ein*ein*dick*0.3, z)))
        vf.append(rf); vb.append(rb)
    for j in range(ny):
        for i in range(nx):
            f = bm.faces.new((vf[j][i], vf[j][i+1], vf[j+1][i+1], vf[j+1][i])); f.normal_flip()
            bm.faces.new((vb[j][i], vb[j][i+1], vb[j+1][i+1], vb[j+1][i]))
    for i in range(nx):
        bm.faces.new((vf[0][i+1], vf[0][i], vb[0][i], vb[0][i+1])); bm.faces.new((vf[ny][i], vf[ny][i+1], vb[ny][i+1], vb[ny][i]))
    for j in range(ny):
        bm.faces.new((vf[j][0], vf[j+1][0], vb[j+1][0], vb[j][0])); bm.faces.new((vf[j+1][nx], vf[j][nx], vb[j][nx], vb[j+1][nx]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = obj_aus_bm(bm, name, [leder])
    return o, [((tu - 0.5) * bw, -(dick * 0.5 + tiefe(tu, tv)) - 0.002, (tv - 0.5) * bh) for (tu, tv) in tufts]
lehne, kn = kissen("Lehne", 0.56, 0.62, 0.11, 0.035, 34, 38, 4, 4)
lehne.location = (0, 0.24, 0.98); lehne.rotation_euler = (math.radians(-10), 0, 0)
sitz, kn2 = kissen("Sitz", 0.56, 0.52, 0.12, 0.03, 34, 32, 3, 4)
sitz.rotation_euler = (math.radians(-90), 0, 0); sitz.location = (0, 0.0, 0.5)
for (ob, kk) in ((lehne, kn), (sitz, kn2)):
    for p in kk:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=5, radius=0.007, location=p)
        b = bpy.context.object; b.data.materials.append(knopf); b.parent = ob; bpy.ops.object.shade_smooth()
def box(loc, sc, m, bw=0.02, seg=3):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o = bpy.context.object; o.scale = sc; o.data.materials.append(m)
    bpy.ops.object.transform_apply(scale=True); b = o.modifiers.new("b", "BEVEL"); b.width = bw; b.segments = seg; bpy.ops.object.shade_smooth(); return o
for sx in (-1, 1):
    box((sx*0.31, 0.02, 0.66), (0.07, 0.44, 0.05), leder, 0.02, 3)
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.016, depth=0.16, location=(sx*0.31, 0.06, 0.56)); bpy.context.object.data.materials.append(metall); bpy.ops.object.shade_smooth()
bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.03, depth=0.3, location=(0, 0, 0.3)); bpy.context.object.data.materials.append(metall); bpy.ops.object.shade_smooth()
bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.045, depth=0.14, location=(0, 0, 0.17)); bpy.context.object.data.materials.append(schwarz); bpy.ops.object.shade_smooth()
for k in range(5):
    a = k * 2 * math.pi / 5
    o = box((math.cos(a)*0.17, math.sin(a)*0.17, 0.085), (0.34, 0.05, 0.035), metall, 0.01, 2); o.rotation_euler = (0, math.radians(-6), a)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=0.032, location=(math.cos(a)*0.32, math.sin(a)*0.32, 0.034))
    r = bpy.context.object; r.scale = (1, 0.7, 1); r.data.materials.append(schwarz); bpy.ops.object.shade_smooth()
box((0, 0.24, 0.6), (0.08, 0.025, 0.25), metall, 0.008, 2)
export(os.path.join(OUT, "sessel.glb"))
