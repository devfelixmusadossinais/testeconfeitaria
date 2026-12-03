exec(open(r"C:/Users/Lk_Lu/OneDrive/Área de Trabalho/Confeitaria/modelos/teste-sam/src/crop.py", encoding="utf-8").read())
REF = r"C:/Users/Lk_Lu/OneDrive/Área de Trabalho/Confeitaria/referencias/bolo-referencia.png"
S = r"C:/Users/Lk_Lu/AppData/Local/Temp/claude/s/188369618792/scratchpad/A/"
crop(REF, S+"ref_full_grid.png", 0, 0, 500, 574, 2, grid=50)
crop(REF, S+"ref_top.png", 20, 30, 480, 260, 2)
crop(REF, S+"ref_side.png", 0, 250, 500, 574, 2)
