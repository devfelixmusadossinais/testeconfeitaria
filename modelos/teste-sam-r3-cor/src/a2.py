import bpy, numpy as np
o = bpy.data.objects["geometry_0"]; me = o.data
co = np.array([v.co[:] for v in me.vertices])
# eixo: centro pelas paredes entre z -0.2 e 0.05
m = (co[:,2] > -0.24) & (co[:,2] < 0.07)
cx, cy = co[m,0].mean(), co[m,1].mean()
# melhor: ajuste de circulo por minimos quadrados
x, y = co[m,0], co[m,1]
A = np.c_[2*x, 2*y, np.ones(len(x))]; b = x*x + y*y
sol = np.linalg.lstsq(A, b, rcond=None)[0]
cx, cy = sol[0], sol[1]; R = np.sqrt(sol[2] + cx*cx + cy*cy)
print("centro", cx, cy, "R", R)
r = np.hypot(co[:,0]-cx, co[:,1]-cy)
# parede = r em [R-0.01, R+0.03]
for z0 in np.arange(-0.32, -0.22, 0.005):
    mm = (co[:,2]>=z0)&(co[:,2]<z0+0.005)
    if mm.sum(): print("z %.3f n=%3d r: %s" % (z0, mm.sum(), np.percentile(r[mm], [0,10,50,90,100]).round(3)))
print("---- topo")
for z0 in np.arange(0.07, 0.13, 0.004):
    mm = (co[:,2]>=z0)&(co[:,2]<z0+0.004)
    if mm.sum(): print("z %.3f n=%3d r: %s" % (z0, mm.sum(), np.percentile(r[mm], [0,10,50,90,100]).round(3)))
# normais da superficie superior: faces com normal z>0.9 e r<0.3
zs = [p.center.z for p in me.polygons if p.normal.z > 0.9 and np.hypot(p.center.x-cx, p.center.y-cy) < 0.3]
print("faces topo planas", len(zs), np.percentile(zs, [5,25,50,75,95]).round(4) if zs else None)
zb = [p.center.z for p in me.polygons if p.normal.z < -0.9]
print("faces viradas p/ baixo", len(zb), np.percentile(zb, [5,50,95]).round(4) if zb else None)
