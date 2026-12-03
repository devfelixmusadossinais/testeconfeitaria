S = r"C:/Users/Lk_Lu/OneDrive/Área de Trabalho/Confeitaria/modelos/teste-sam/src/"
exec(open(S + "config.py", encoding="utf-8").read())
exec(open(S + "retoque.py", encoding="utf-8").read())
retocar(TEX_DIR + "/bolo_lateral_raw.png", TEX_DIR + "/bolo_lateral.png", 0.4232725711528957, (0.515, 0.03))
print("ok")
