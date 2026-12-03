# Regras do projeto Confeitaria

## Modelo de IA por tipo de tarefa

- **Modelos 3D (Blender, GLB, texturas, materiais, renders dos produtos):** sempre delegar para o agente **Opus** (`Agent` com `model: "opus"`). Quem conversa com o Lucas não executa a modelagem direto.
- **Textualização (textos do site, descrições de produto, copy, legendas):** também sempre com o agente **Opus**.
- Se o Opus não puder ser usado por algum motivo, avisar o Lucas antes de usar outro modelo. Não trocar em silêncio.

## Modelos 3D

- O Lucas passa as medidas exatas (diâmetro e altura em cm) de cada produto. Usar essas medidas; não estimar.
- Um GLB único por produto, que se ajusta ao tamanho pelo `ar_escala` em `dados/produtos.json`. Não criar um modelo por tamanho.
- **A foto de referência é a referência final.** O modelo gerado (SAM) serve só como base para não construir do zero; do modelo, manter apenas o que já bate com a foto. Nenhuma regra genérica ("sem transbordar", "sem escorrer" etc.) vale mais que a foto.
- Seguir a foto de referência o mais fiel possível: quantidade, posição e corte dos morangos, fita/barbante, cor do chantilly, textura da massa. Não inventar decoração que não esteja na foto. Se a foto tiver um detalhe que o modelo antigo não tem (por exemplo a fita), criar.
- Prato padronizado: o mesmo prato redondo para todos os produtos.
- Não sobrescrever os GLBs atuais em `modelos/` e `public/modelos/`. Novas versões vão em `modelos/v2/` (ou pasta nova) e só substituem no site depois do Lucas aprovar os renders.
- O Blender do Lucas fica aberto; o addon MCP escuta em `localhost:9876` (JSON terminado em byte nulo, requisição `{"type":"execute","code":...,"strict_json":false}`). Se não responder, avisar em vez de insistir.
