exec(open(r"C:/Users/Lk_Lu/OneDrive/Área de Trabalho/Confeitaria/modelos/teste-sam/src/crop.py", encoding="utf-8").read())
REF = r"C:/Users/Lk_Lu/OneDrive/Área de Trabalho/Confeitaria/referencias/bolo-referencia.png"
S = r"C:/Users/Lk_Lu/AppData/Local/Temp/claude/s/188369618792/scratchpad/A/"
crop(REF, S+"ref_meia.png", 80, 110, 260, 210, 4)
crop(REF, S+"ref_inteiro.png", 220, 100, 400, 210, 4)
crop(REF, S+"ref_fundo.png", 60, 30, 440, 130, 2)
crop(REF, S+"ref_laco.png", 140, 320, 400, 574, 2)
