# teste: só o corpo (bake da lateral)
S = r"C:/Users/Lk_Lu/OneDrive/Área de Trabalho/Confeitaria/modelos/teste-sam/src/"
exec(open(S + "config.py", encoding="utf-8").read())
exec(open(S + "corpo.py", encoding="utf-8").read())
import time
t = time.time()
limpar_cena()
sam = importar_sam()
parede, hs, voff = criar_parede()
img, path = bake_parede(sam, parede)
print("bake ok", path, "hs", hs, round(time.time() - t, 1), "s")
