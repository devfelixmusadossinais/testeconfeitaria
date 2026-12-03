EXPORTAR = False
S = r"C:/Users/Lk_Lu/OneDrive/Área de Trabalho/Confeitaria/modelos/teste-sam/src/"
exec(open(S + "build_bolo.py", encoding="utf-8").read())
P = r"C:/Users/Lk_Lu/AppData/Local/Temp/claude/s/188369618792/scratchpad/A/"
OBJS = TODOS
SHOTS = [(P + "it1_frente.png", 0, 12, 1.0), (P + "it1_45.png", 35, 30, 1.0), (P + "it1_topo.png", 0, 75, 1.0)]
SAMPLES = 24; RES = 640
exec(open(S + "preview.py", encoding="utf-8").read())
