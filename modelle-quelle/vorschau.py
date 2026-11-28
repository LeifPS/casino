
import bpy, math
from mathutils import Vector
def vorschau(pfad, ziel=(0,0,0.7), pos=(0,-3.2,2.9), lens=40, w=1100, h=620):
    sc = bpy.context.scene
    for o in [o for o in sc.objects if o.name.startswith("_V")]: bpy.data.objects.remove(o, do_unlink=True)
    cam = bpy.data.cameras.new("_Vcam"); cam.lens = lens
    co = bpy.data.objects.new("_Vcam", cam); sc.collection.objects.link(co)
    co.location = pos
    d = Vector(ziel) - Vector(pos); co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    sc.camera = co
    for i, (lp, e) in enumerate([((2, -2, 4), 600), ((-3, 1, 3), 300), ((0, 3, 3.5), 250)]):
        L = bpy.data.lights.new("_Vl%d" % i, 'AREA'); L.energy = e; L.size = 3
        lo = bpy.data.objects.new("_Vl%d" % i, L); sc.collection.objects.link(lo); lo.location = lp
        lo.rotation_euler = (Vector((0,0,0.7)) - Vector(lp)).to_track_quat('-Z','Y').to_euler()
    if not sc.world: sc.world = bpy.data.worlds.new("W")
    sc.world.use_nodes = True
    sc.world.node_tree.nodes["Background"].inputs[0].default_value = (0.03, 0.07, 0.14, 1)
    sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0.6
    sc.render.engine = 'BLENDER_EEVEE'
    sc.render.resolution_x = w; sc.render.resolution_y = h; sc.render.resolution_percentage = 100
    sc.render.filepath = pfad; sc.render.image_settings.file_format = 'PNG'
    bpy.ops.render.render(write_still=True)
    for o in [o for o in sc.objects if o.name.startswith("_V")]: bpy.data.objects.remove(o, do_unlink=True)
