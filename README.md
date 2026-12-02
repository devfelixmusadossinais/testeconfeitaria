# Minha Doceria — modelo de site para confeitarias

Cardápio-loja estático (sem backend) com foto grande, sacola e pedido por WhatsApp. O 3D e a realidade aumentada (ver o doce na mesa, no tamanho escolhido) são o diferencial, não o argumento principal de venda. Acompanha marca (logo e identidade) e um painel financeiro em `/admin/`. Gerado por um script Node (`scripts/build.mjs`), sem framework e sem CDN.

## Rodar

```
npm install
npm run build          # gera dist/
npx serve dist -l 4173 # http://localhost:4173
npm test               # testes no navegador (serve rodando + Chrome instalado)
```

## O que tem

- **Vitrine** com abas de categoria fixas no topo (Promoções, Bolos, Ovos, Docinhos, Tortas, Presentes), busca e aba ativa conforme a rolagem. Sombras em camadas, botões em relevo 3D, cards que inclinam com brilho ao passar o mouse, esferas decorativas com parallax no hero e confete ao adicionar na sacola (a logo segue como a animação principal). `prefers-reduced-motion` desliga tudo.
- **Modal do produto** ao tocar no card: fotos, tamanhos em carrossel (arrasta para o lado), complementos opcionais, recado e quantidade. O 3D não abre sozinho: "Ver modelo 3D" abre com as medidas; "Ver na minha mesa" abre antes um pop-up "Qual tamanho você deseja?" (com valores) e depois mostra o modelo no tamanho escolhido e chama o AR no celular. Cada produto também tem URL própria (`/produto/<slug>/`) com Open Graph para o WhatsApp.
- **Sacola**: barra de frete grátis, complementos de 1 clique, order bump, desconto Pix, entrega ou retirada com data mínima de 48h, perfil do cliente (salvo só no aparelho) e mensagem organizada para o WhatsApp. O pedido só vale depois que o cliente envia a mensagem.
- **`/marca/`** identidade do modelo: versões da logo, cores, tipografia, arquivos SVG.
- **`/admin/`** painel financeiro (ver abaixo).
- **`/calibrar/`** (interno, noindex) para ajustar a escala do AR.

## Trocar de cliente

- `dados/loja.json`: nome, WhatsApp, frete, desconto Pix, horários, textos.
- `dados/produtos.json`: um item por produto (slug, nome, categoria, descrição, fotos, `modelo3d`, opções com preço/cm/porções/`ar_escala`, `promocao`, complementos), mais a lista de complementos e o order bump.
- `public/fotos/`, `public/modelos/`: imagens e GLBs.
- Logo e cores: `src/logo.mjs` e as variáveis no topo de `src/styles.css`.

**Troque o WhatsApp de exemplo** (`whatsapp` em `dados/loja.json`, hoje `5538999999999`) e o `url_site` antes de entregar a um cliente.

## Painel financeiro (`/admin/`)

PIN no primeiro acesso e filtro por data em todas as telas (hoje, 7 dias, mês, mês passado, ano, tudo ou datas livres).

- **Resumo:** vendas, gastos, lucro e investido, comparados com o período anterior (em R$); gráfico dos últimos 6 meses; onde mais gastou; mais vendidos com os tamanhos; dicas em reais.
- **Vendas:** produto, tamanho, quantidade, valor (preenche pelo cardápio), forma de pagamento e situação (pago, encomenda a receber, cancelado).
- **Gastos:** únicos ou que se repetem (semanal, quinzenal, mensal). Os recorrentes entram uma vez e contam sozinhos em cada período, até hoje.
- **Investimentos:** com estimativa de em quantos meses o investimento volta, pelo lucro dos últimos 90 dias.
- **Produtos (catálogo estilo CMS):** é uma miniatura do site dentro do admin: abas, categorias e cards iguais aos da loja. Clique no produto para editar, arraste para mudar de lugar (inclusive para outra categoria), oculte o que acabou, use o "Novo produto" de cada categoria. O editor tem nome, categoria, descrição, fotos (envio, ordem, foto principal), tamanhos e preços, promoção, selo e complementos, com "Voltar aos produtos" sem sair do painel. Há também o modo Lista. O produto criado aparece em Vendas e em Receitas (sem dados, "aguardando receita"); criar uma receita como "produto novo" também cria o produto. **Publicar no site** grava o catálogo para o site ler (protótipo: vale só neste navegador, com aviso e "Voltar ao original"). No Supabase, as fotos vão para o Storage e o Publicar vira um build no Netlify.
- **Ingredientes:** cadastrados uma vez (embalagem + preço pago). Se o preço mudar, atualize ali: o painel guarda o histórico e mostra, em R$, quanto subiu ou caiu o custo das receitas que usam o ingrediente.
- **Receitas:** o produto não é fixo. "Adicionar receita" monta a receita com ingredientes e quantidades (e outros custos, como caixa e gás); o custo por item sai sozinho, com a sobra em R$ e a margem, o preço sugerido para a margem que você quiser e o ranking de onde ganha mais e menos. Ingrediente novo criado dentro da receita já fica salvo. A receita pode ser ligada a um item do cardápio, e aí o custo vai para as vendas.
- **Dados:** exemplo, backup em CSV/JSON, importação, trocar PIN, apagar tudo. O JSON (inclui ingredientes e receitas) usa campos simples (vendas: data, slug, opcao, qtd, valor, status, pagamento) para facilitar uma integração futura com um robô de WhatsApp.

**Limite importante:** é um site estático, então os dados ficam só no `localStorage` do navegador de quem usa (nada vai para servidor) e o PIN é proteção básica local, não um login de verdade. Para usar em mais de um aparelho, com login, backup na nuvem e o robô do WhatsApp lançando vendas, é preciso um backend (próxima etapa).

## Fotos

- Fotos do cardápio (`ia-*`): geradas por IA (ChatGPT, via Codex CLI) só para a demonstração; prompts em `scripts/gerar-fotos.mjs`. Não são produtos reais. Detalhes em `public/fotos/CREDITOS.md`.
- Para cliente real, a foto certa é a da própria confeitaria (com autorização).
- Fluxo: fotos em `fotos-src/`, `node scripts/otimizar-fotos.mjs` (só processa as fotos citadas em `dados/produtos.json`), depois o build.
- Arquivos antigos sem prefixo `ia-` e `render-*` não são mais usados e podem ser apagados.

## Calibrar o AR

O GLB atual não está em escala real. Abra `/calibrar/`, escolha produto e opção, ajuste com a régua de 20 cm e copie o `ar_escala` para `dados/produtos.json`, marcando `calibrado: true`. Hoje o naked cake está com Médio = 20 cm de diâmetro (`ar_escala` 0.28) e o ovo com valores estimados, ambos **`calibrado: false`**. O site não promete precisão de milímetro.

## Netlify

- Build command: `npm run build`
- Publish directory: `dist`

(`netlify.toml` já tem isso.)

## Licenças a verificar antes de cobrar cliente

- **Modelos 3D**: gerados no playground do SAM 3D da Meta. SAM License: **a verificar** se o uso comercial no produto de um cliente é permitido.
- **Fotos geradas por IA**: **a verificar** os termos atuais de uso comercial do serviço de imagem.
- **model-viewer** (Google): Apache-2.0, copiado em `public/vendor/`.
- **Fontes** Fraunces, Manrope e Pacifico (pacotes fontsource): licença OFL, **a verificar** o texto atual antes de distribuir.

## Notas técnicas

- O `<model-viewer>` só carrega no clique em "Ver modelo 3D" ou "Ver na minha mesa".
- O model-viewer 4.4.0 lança erro interno se `scale` mudar depois de carregar; por isso o 3D é recriado ao trocar o tamanho, e o `/calibrar/` simula a escala pela distância da câmera.
- Minha Doceria é um modelo de demonstração (marca fictícia, aviso no rodapé).
