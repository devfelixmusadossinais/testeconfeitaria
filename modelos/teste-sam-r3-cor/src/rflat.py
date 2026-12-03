# render rapido (workbench, textura sem luz) ortografico de frente, para medir camadas
import bpy, math
from mathutils import Vector
S = r"C:/Users/Lk_Lu/AppData/Local/Temp/claude/s/188369618792/scratchpad/A/"
sc = bpy.context.scene
cam = bpy.data.objects.get("flatcam")
if not cam:
    cd = bpy.data.cameras.new("flatcam"); cam = bpy.data.objects.new("flatcam", cd); sc.collection.objects.link(cam)
cam.data.type = 'ORTHO'; cam.data.ortho_scale = ORTHO
sc.camera = cam
sc.render.engine = 'BLENDER_WORKBENCH'
sc.display.shading.light = 'FLAT'; sc.display.shading.color_type = 'TEXTURE'
sc.render.resolution_x = sc.render.resolution_y = 800
sc.render.film_transparent = False
for tag, az in VIEWS:
    cam.location = Vector((CEN[0] + 5*math.sin(az), CEN[1] - 5*math.cos(az), CEN[2]))
    cam.rotation_euler = (math.pi/2, 0, az)
    sc.render.filepath = S + f"flat_{NAME}_{tag}.png"
    bpy.ops.render.render(write_still=True)
print("ok")
