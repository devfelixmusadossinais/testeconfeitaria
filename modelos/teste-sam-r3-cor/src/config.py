# Configuração do MODELO A (bolo do SAM reeditado).
# Troque DIAMETRO_CM e ALTURA_CM quando o Lucas mandar as medidas exatas e rode build_bolo.py de novo.
DIAMETRO_CM = 20.0   # provisório
ALTURA_CM = 13.5     # provisório: altura da massa (sem chantilly e morangos), tirada da proporção da foto (~0,675 x diâmetro)

ROOT = r"C:/Users/Lk_Lu/OneDrive/Área de Trabalho/Confeitaria"
SRC = ROOT + "/modelos/teste-sam-r3/src"
SAM_GLB = ROOT + "/modelos/bolo-naked-cake.glb"       # só leitura
OUT_GLB = ROOT + "/modelos/teste-sam-r3/bolo-naked-cake.glb"
TEX_DIR = ROOT + "/modelos/teste-sam-r3/src/tex"        # texturas intermediárias (geradas)

R = DIAMETRO_CM / 200.0     # raio em metros
H = ALTURA_CM / 100.0       # altura em metros
K = R / 0.10                # fator de escala em relação ao bolo de 20 cm (decoração escala junto)

# medidas do SAM no espaço dele (medidas com analisar.py / a2.py)
SAM_CX, SAM_CY = -0.00067, 0.00037
SAM_ZB = -0.292      # base do bolo (em cima do prato)
SAM_ZT = 0.095       # topo da massa (onde começa o chantilly)
