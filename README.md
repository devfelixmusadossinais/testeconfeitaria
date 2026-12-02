# Doce Ateliê — demo v2 (cardápio com 3D e AR para confeitarias)

Site estático gerado por um script Node (`scripts/build.mjs`). Sem backend, sem framework, sem CDN.

## Como rodar

```
npm install
npm run build          # gera dist/
npx serve dist -l 4173 # abre em http://localhost:4173
npm test               # testes no navegador (precisa do serve rodando e do Chrome instalado)
```

Fotos novas: coloque em `fotos-src/` e rode `node scripts/otimizar-fotos.mjs` antes do build.

## Trocar de cliente

Tudo que é do cliente fica em:

- `dados/loja.json` — nome, WhatsApp, frete, desconto Pix, horários, textos.
- `dados/produtos.json` — um item por produto (slug, nome, categoria, descricao, fotos, modelo3d, opcoes com preço/cm/porções/`ar_escala`, complementos, relacionados), mais a lista de complementos e o order bump.
- `public/fotos/`, `public/modelos/` — imagens e GLBs.

**Troque o WhatsApp de exemplo** (`whatsapp` em `dados/loja.json`, hoje `5538999999999`) e o `url_site` antes de publicar. Nada de preço ou produto está escrito no layout.

## Calibrar o AR

O GLB atual não está em escala real. Abra `/calibrar/` (página interna, noindex), escolha o produto e a opção, ajuste a escala com a régua de 20 cm ao lado e copie o `ar_escala` para `dados/produtos.json`, trocando `calibrado` para `true`. Hoje o naked cake está com tamanho Médio = 20 cm de diâmetro (`ar_escala` 0.28) e **`calibrado: false`**; o ovo também. O site não promete precisão de milímetro.

## Netlify

- Build command: `npm run build`
- Publish directory: `dist`

(`netlify.toml` já tem isso.) Não foi feito deploy.

## Fotos

- Produtos com 3D usam os renders do modelo como foto provisória (marcado na página do produto).
- Os demais produtos mostram placeholder "FOTO A INCLUIR" até existirem fotos. Unsplash e Pexels bloquearam o download automático, então nenhuma foto de banco foi baixada. Lista do que falta e tabela de créditos em `public/fotos/CREDITOS.md`.
- Para cliente real, a foto certa é a da própria confeitaria (com autorização), não banco de imagem.

## Licenças a verificar antes de cobrar cliente

- **Modelos 3D**: gerados no playground do SAM 3D da Meta. SAM License: **a verificar** se o uso comercial no produto de um cliente é permitido.
- **Fotos de Unsplash/Pexels**: checar os termos atuais no momento do uso. **A verificar.**
- **model-viewer** (Google): Apache-2.0, copiado em `public/vendor/`.
- **Fontes** Manrope e IBM Plex Mono (via pacotes fontsource): licença OFL, **a verificar** o texto atual antes de distribuir.

## Observações técnicas

- O `<model-viewer>` só carrega quando a pessoa clica em "Ver modelo 3D" ou "Ver na minha mesa".
- O model-viewer 4.4.0 lança erro interno se `scale` mudar depois de carregado; por isso o 3D é recriado ao trocar o tamanho, e o `/calibrar/` simula a escala pela distância da câmera.
- Marca "Doce Ateliê" é fictícia (aviso no rodapé).
