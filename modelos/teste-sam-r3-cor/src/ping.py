import bpy
print(bpy.app.version_string, [o.name for o in bpy.data.objects][:30], len(bpy.data.objects))
