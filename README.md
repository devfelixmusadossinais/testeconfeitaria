# Minha Doceria — modelo de site para confeitarias

Cardápio-loja estático (sem backend) com foto grande, escolha de tamanho, 3D e realidade aumentada, sacola e pedido por WhatsApp. Acompanha marca (logo e identidade) e um painel financeiro em `/admin/`. Gerado por um script Node (`scripts/build.mjs`), sem framework e sem CDN.

## Rodar

```
npm install
npm run build          # gera dist/
npx serve dist -l 4173 # http://localhost:4173
npm test               # testes no navegador (serve rodando + Chrome instalado)
```

## O que tem

- **Vitrine** com abas de categoria fixas no topo (Promoções, Bolos, Ovos, Docinhos, Tortas, Presentes), busca e destaque da aba conforme a rolagem.
- **Modal do produto** ao tocar no card: fotos, tamanho (cm e porções), "Em dúvida do tamanho? Veja na sua própria mesa" (3D com cotas e AR no tamanho escolhido), complementos opcionais, recado e quantidade. Cada produto também tem URL própria (`/produto/<slug>/`) com Open Graph para o WhatsApp.
- **Sacola**: barra de frete grátis, complementos de 1 clique, order bump, desconto Pix, entrega ou retirada com data mínima de 48h, perfil do cliente (salvo só no aparelho) e mensagem organizada para o WhatsApp. O pedido só vale depois que o cliente envia a mensagem.
- **Única animação do site: a logo** (selo, fatia de bolo desenhada, cobertura escorrendo, cereja, nome em letras). Sem animação em scroll, em cards ou em outros lugares. `prefers-reduced-motion` desliga.
- **`/marca/`** identidade do modelo: versões da logo, cores, tipografia, arquivos SVG.
- **`/admin/`** painel financeiro (ver abaixo).
- **`/calibrar/`** (interno, noindex) para ajustar a escala do AR.

## Trocar de cliente

Tudo do cliente fica em:

- `dados/loja.json`: nome, WhatsApp, frete, desconto Pix, horários, textos.
- `dados/produtos.json`: um item por produto (slug, nome, categoria, descrição, fotos, `modelo3d`, opções com preço/cm/porções/`ar_escala`, `promocao`, complementos), mais a lista de complementos e o order bump.
- `public/fotos/`, `public/modelos/`: imagens e GLBs.
- Logo e cores: `src/logo.mjs` e as variáveis no topo de `src/styles.css`.

**Troque o WhatsApp de exemplo** (`whatsapp` em `dados/loja.json`, hoje `5538999999999`) e o `url_site` antes de entregar a um cliente.

## Painel financeiro (`/admin/`)

PIN no primeiro acesso, lançamentos de receita, gasto e investimento, resumo do mês com margem e retorno do investimento, gráfico dos últimos 6 meses, "para onde vai o dinheiro", alavancas ("usar 5% menos em Ingredientes aumenta o lucro em R$ X"), simulador "E se…?" (preço e cada custo), backup em CSV/JSON e dados de exemplo.

**Limite importante:** é um site estático, então os dados ficam só no `localStorage` do navegador de quem usa (nada vai para servidor) e o PIN é uma proteção básica local, não um login de verdade. Para o cliente usar em mais de um aparelho, com login e backup na nuvem, é preciso um backend (próxima etapa).

## Fotos

- Fotos dos doces: Wikimedia Commons (licença livre, com crédito), só para a demonstração. Tabela com autor e licença em `public/fotos/CREDITOS.md`.
- Bolo e ovo também têm renders do modelo 3D como foto extra (SAM 3D).
- Para cliente real, a foto certa é a da própria confeitaria (com autorização), não banco de imagem.
- Fluxo: colocar fotos em `fotos-src/`, rodar `node scripts/otimizar-fotos.mjs`, depois o build. Scripts de coleta usados: `coletar-commons.mjs`, `folha-contatos.mjs`, `baixar-escolhidas.mjs`.

## Calibrar o AR

O GLB atual não está em escala real. Abra `/calibrar/`, escolha produto e opção, ajuste com a régua de 20 cm e copie o `ar_escala` para `dados/produtos.json`, marcando `calibrado: true`. Hoje o naked cake está com Médio = 20 cm de diâmetro (`ar_escala` 0.28) e o ovo com valores estimados, ambos **`calibrado: false`**. O site não promete precisão de milímetro.

## Netlify

- Build command: `npm run build`
- Publish directory: `dist`

(`netlify.toml` já tem isso.)

## Licenças a verificar antes de cobrar cliente

- **Modelos 3D**: gerados no playground do SAM 3D da Meta. SAM License: **a verificar** se o uso comercial no produto de um cliente é permitido.
- **Fotos** (Wikimedia Commons): CC BY e CC BY-SA exigem crédito; CC BY-SA tem regra de compartilhamento. **A verificar** na página de cada arquivo.
- **model-viewer** (Google): Apache-2.0, copiado em `public/vendor/`.
- **Fontes** Fraunces, Manrope e Pacifico (pacotes fontsource): licença OFL, **a verificar** o texto atual antes de distribuir.

## Notas técnicas

- O `<model-viewer>` só carrega no clique em "Ver modelo 3D" ou "Ver na minha mesa".
- O model-viewer 4.4.0 lança erro interno se `scale` mudar depois de carregar; por isso o 3D é recriado ao trocar o tamanho, e o `/calibrar/` simula a escala pela distância da câmera.
- Minha Doceria é um modelo de demonstração (marca fictícia, aviso no rodapé).
