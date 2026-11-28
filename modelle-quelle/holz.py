
import numpy as np, bpy
def _noise(w, h, cells, rng):
    g = rng.random((cells, cells))
    ys = np.linspace(0, cells, h, endpoint=False); xs = np.linspace(0, cells, w, endpoint=False)
    yi = ys.astype(int); xi = xs.astype(int); yf = ys - yi; xf = xs - xi
    yf = yf*yf*(3-2*yf); xf = xf*xf*(3-2*xf)
    y1 = (yi+1) % cells; x1 = (xi+1) % cells; yi = yi % cells; xi = xi % cells
    a = g[yi][:, xi]; b = g[yi][:, x1]; c = g[y1][:, xi]; d = g[y1][:, x1]
    xf = xf[None, :]; yf = yf[:, None]
    return (a*(1-xf) + b*xf)*(1-yf) + (c*(1-xf) + d*xf)*yf
def fbm(w, h, base, okt, seed):
    rng = np.random.default_rng(seed); s = np.zeros((h, w)); amp = 1; tot = 0
    for o in range(okt):
        s += amp * _noise(w, h, base * 2**o, rng); tot += amp; amp *= 0.5
    return s / tot
def holzbild(name, w=1024, h=1024, seed=3, dunkel=(0.16,0.07,0.025), hell=(0.62,0.32,0.12), wurzel=True):
    n1 = fbm(w, h, 4, 6, seed); n2 = fbm(w, h, 12, 4, seed+1)
    y = np.linspace(0, 1, h)[:, None]; x = np.linspace(0, 1, w)[None, :]
    if wurzel:
        v = np.sin((n1 * 14 + n2 * 3) * np.pi) * 0.5 + 0.5
        knoten = fbm(w, h, 9, 3, seed+2); v = v * 0.75 + (knoten > 0.62) * 0.25 * np.sin(knoten*80)
    else:
        v = np.sin((y * 40 + n1 * 8) * np.pi) * 0.5 + 0.5
    v = np.clip(np.clip(v, 0, 1) ** 1.4 + (n2 - 0.5) * 0.25, 0, 1)
    d = np.array(dunkel); l = np.array(hell)
    rgb = d[None, None, :] * (1 - v[..., None]) + l[None, None, :] * v[..., None]
    img = bpy.data.images.get(name) or bpy.data.images.new(name, w, h)
    px = np.ones((h, w, 4), dtype=np.float32); px[..., :3] = rgb
    img.pixels.foreach_set(px.ravel()); img.pack()
    return img
def holzmat(name, img, rough=0.22):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    t = nt.nodes.new("ShaderNodeTexImage"); t.image = img
    nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough; b.inputs["Coat Weight"].default_value = 0.8
    return m
