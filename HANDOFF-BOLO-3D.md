# Handoff: mockup 3D do bolo (naked cake de morango)

Cole isto numa sessão nova do Claude Code, aberta na pasta do projeto Confeitaria.

---

Oi, Claude. Vamos continuar o modelo 3D do naked cake de morango do site da confeitaria. Leia antes o `CLAUDE.md` da raiz: ele tem as regras do projeto, incluindo usar o agente Opus para modelagem 3D e a foto como referência final.

## Objetivo

Um GLB realista do bolo, usado no site com o `<model-viewer>` e no AR "Ver na minha mesa". Ele precisa ser fiel à foto em formas, cores e tamanhos. É só visual: sem animação, e o interior pode ser oco. Só o produto, sem prato e sem talher.

## Referência

- Foto: `referencias/bolo-referencia.png`. É a **referência final**: o que estiver na foto vale mais que qualquer regra genérica.
- O bolo tem formato de cilindro porque é envolvido em plástico (acetato), e isso está correto.

## Estado atual

- **Modelo em andamento:** `modelos/teste-sam/bolo-naked-cake.glb`, gerado pelos scripts em `modelos/teste-sam/src/`. O principal é `build_bolo.py`. As medidas ficam em `config.py` (`DIAMETRO_CM`, `ALTURA_CM`) e a exportação é feita pelo `exportar.py`.
- **Como foi feito:** a textura do modelo gerado pelo SAM (`modelos/bolo-naked-cake.glb`, original intocado) foi transferida para um cilindro limpo, com as camadas reproporcionadas pela foto. O topo é novo: camada de chantilly, conchinhas, 9 morangos (5 inteiros e 4 metades) e barbante de juta com fio dourado e laço.
- **Renders:**
  - modelo atual, no render padrão: `renders/teste-sam/bolo_frente.png`, `bolo_45.png` e `bolo_topo.png`;
  - SAM original, para comparar: `renders/referencia-sam/sam_original_45.png`.
- **Medidas provisórias:** 20 cm de diâmetro e 13,5 cm de altura, na proporção da foto. O Lucas vai mandar as medidas exatas de cada tamanho. Um GLB só serve para todos os tamanhos, porque o site escala pelo `ar_escala` em `dados/produtos.json`.
- **Rodada de correção do topo: já terminou.** Os renders e o GLB em `teste-sam` são a versão nova. O que mudou nela:
  - morangos de 4,1 a 4,4 cm (inteiros) e de 4,4 a 4,8 cm (metades), deitados e afundados uns 3 mm no creme;
  - sem clearcoat; o material imita o do SAM, com metálico 1 e rugosidade 1;
  - cores amostradas da foto e escurecidas umas 1,5 vez para compensar a luz do render padrão;
  - chantilly salmão em conchinha baixa;
  - a mancha branca do topo saiu.

  **O que ainda falta:** ficam pequenos vãos entre os morangos, e a faixa de creme liso entre eles e a borda está maior que na foto. O formato dos morangos ainda é regular demais. Medida na foto, a proporção indica morangos de 5 a 6 cm num bolo de 20 cm, então a medida real do bolo vai decidir isso.

## Feedback do Lucas

**Aprovado, não mexer:**
- O corpo e as camadas, com a textura e as cores do SAM.
- O barbante com laço.

**Precisa corrigir (último feedback, vale acima do histórico abaixo):**

O topo já passou por duas versões, e as duas foram rejeitadas por motivos opostos. O ponto certo fica no meio.

1. **Brilho dos morangos.**
   - Versão 1: brilhantes, com clearcoat. Ficaram "ultra-realistas a ponto de estranhar", com cara de plástico.
   - Versão 2: opacos, com o material copiado do SAM (metálico 1, rugosidade 1). Ficaram "estranhos", sem vida.
   - **Alvo:** morango de verdade, com o brilho natural e suave de fruta fresca, só uns reflexos leves. Nem plástico, nem fosco. Use um material físico normal (metálico 0, rugosidade em torno de 0,35 a 0,5, sem clearcoat ou com bem pouco). Não copie o material do SAM.
2. **Forma dos morangos.** Hoje está regular demais. Deixe cada morango um pouco diferente, com assimetria e ponta e ombro variados. Não precisa ser ultra-realista; precisa parecer natural.
3. **Cor do chantilly.**
   - Versão 1: branco demais.
   - Versão 2: rosado. Ficou estranho.
   - **Alvo:** o tom da foto, um creme pêssego e salmão bem claro, puxado para o bege. Amostre na foto e compare o render lado a lado com ela até bater.
4. **Formato do chantilly.** A conchinha atual ficou feia. Copie o desenho dos bicos da foto: tamanho, quantidade, como passam da borda e o volume.
5. **Morangos no topo.** Siga a quantidade, a posição e o corte da foto. Feche os vãos entre eles e diminua a faixa de creme liso até a borda, como na foto. O tamanho tem que ser proporcional ao bolo da foto. Medindo nela, um morango tem uns 30% do diâmetro; ajuste quando o Lucas mandar as medidas.
6. O topo tem que casar com o corpo do SAM e parecer foto de produto, não ilustração.

**Use a skill de Blender** que o Lucas instalou e que carregar nesta sessão, para morango e chantilly realistas: materiais, iluminação e acabamento. Se ela usar o protocolo de outro addon (ahujasid, porta 9876 com `type:"execute_code"`), adapte para o addon oficial que está rodando (veja Ferramentas). Diga ao Lucas qual skill usou e o que ela trouxe.

**Rejeitado em versões anteriores, não repetir:**
- Morango "surrealista", rosado ou saturado.
- Morango brilhante como plástico (versão 1) e morango fosco sem vida (versão 2).
- Chantilly branco demais (versão 1) e chantilly rosado (versão 2). Conchinha feia, diferente dos bicos da foto.
- Ruído ou relevo inventado sobre a textura da massa.
- Decoração diferente da foto.
- Modelo do zero com cara de desenho ou ilustração.

## Ferramentas

- **Blender aberto do Lucas:** o addon MCP oficial da Blender Lab escuta em `localhost:9876`. Use `python -I modelos/ferramentas/bl.py arquivo.py`, que manda o código e imprime o stdout. O protocolo é um JSON `{"type":"execute","code":...,"strict_json":false}` terminado em byte nulo. A cena aberta não tem nada salvo e pode ser limpa.
- **Blender headless:** `"C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" --background --factory-startup --python script.py`
- **Render padrão de comparação**, sempre a partir do GLB exportado, para comparar de forma justa:
  `blender --background --factory-startup --python modelos/ferramentas/render_padrao.py -- "<glb absoluto>" "<pasta de saída absoluta>" <prefixo>`
  Ele imprime `BBOX_CM` com as dimensões.
- **Geradores antigos** em `modelos/ferramentas/`: `morango_gen.py` e `fita_gen.py`. O modelo atual usa geradores novos, que estão em `modelos/teste-sam/src/`.
- **Skills:** o Lucas instalou plugins e skills novos. Veja quais carregaram e use os que servirem pra morango e chantilly realistas. O repositório `kevinbadi/blender-skills` não ajuda direto: os scripts falam o protocolo de outro addon (ahujasid), e as partes da Poly Haven dependem dele.
- **Poly Haven** (gratuito, licença CC0, API pública `api.polyhaven.com`): tem o modelo escaneado `strawberry_chocolate_cake`, com fatias de morango reais. Dá pra aproveitar a textura real do morango; a forma não, porque lá são fatias e não morangos inteiros.

## Regras

- Modelagem pelo agente Opus, conforme o `CLAUDE.md`.
- Não abrir nada em `C:/Users/Lk_Lu/Downloads`, onde há arquivos pessoais. A referência já está em `referencias/`.
- Não sobrescrever `modelos/bolo-naked-cake.glb` nem nada em `public/` ou `dados/`. Só trocar no site depois que o Lucas aprovar os renders.
- Não usar API paga (Meshy, por exemplo) sem confirmar com ele.
- No máximo 2 rodadas de render por iteração, depois mostrar pra ele.
- **Anotar o consumo de cada rodada** (tokens e tempo) para ter a média real. A rodada anterior completa gastou uns 206 mil tokens em cerca de 7 minutos, mas incluiu criar as ferramentas do zero.

## Pendências depois do bolo

- Aplicar as medidas exatas quando o Lucas mandar.
- Ovo de colher: mesmo tratamento, só o produto, sem talher. Antes, peça a foto de referência do ovo.
- Atualizar `dados/produtos.json` (`proporcao_corpo` e `ar_escala`), porque o GLB novo não tem prato.
