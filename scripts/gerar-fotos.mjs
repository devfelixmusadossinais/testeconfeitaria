// Gera as fotos de produto pelo Codex CLI (ferramenta de imagem do ChatGPT) e salva em fotos-src/ia-<nome>.jpg.
// Uso: node scripts/gerar-fotos.mjs [nome ...]   (sem argumentos gera tudo que ainda não existe)
// Requer: Codex CLI logado no ChatGPT. As imagens são geradas por IA e servem só para a demonstração.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const raiz = path.resolve(import.meta.dirname, '..');
const dest = path.join(raiz, 'fotos-src');
fs.mkdirSync(dest, { recursive: true });
const trabalho = fs.mkdtempSync(path.join(os.tmpdir(), 'doceria-gen-'));

const ESTILO = 'Fotografia profissional de comida para cardápio de confeitaria artesanal brasileira. Foto quadrada, luz natural suave de janela, profundidade de campo rasa, cores quentes e apetitosas, fundo limpo em tons de creme ou rosa claro, sem texto, sem logotipo, sem pessoas.';
const FOTOS = {
  'naked-cake-1': 'Naked cake de morango com três camadas de massa branca e creme de baunilha aparente nas laterais, topo cheio de morangos frescos, em um suporte de bolo branco sobre mesa clara.',
  'naked-cake-2': 'Fatia de naked cake de morango em um prato branco, mostrando as camadas de massa, creme e morangos, com o bolo inteiro desfocado ao fundo.',
  'bolo-chantilly-1': 'Fatia de bolo de pão de ló com chantilly e morangos frescos num prato branco com garfo, com o bolo inteiro ao fundo.',
  'bolo-chantilly-2': 'Close de UMA fatia de bolo de pão de ló com recheio de chantilly e morangos fatiados num prato branco pequeno com garfo, em primeiro plano, sem mostrar o bolo inteiro, fundo desfocado rosa claro.',
  'bolo-chocolate-1': 'Bolo de chocolate redondo com cobertura brilhante de brigadeiro e granulado, uma fatia cortada mostrando a massa fofa e úmida.',
  'bolo-cenoura-1': 'Bolo de cenoura com cobertura de chocolate brilhante escorrendo, uma fatia cortada num prato, mostrando a massa alaranjada.',
  'cupcake-1': 'Seis cupcakes de baunilha com cobertura cremosa rosa em bico de confeiteiro, confeitos coloridos e um morango no topo, numa boleira branca.',
  'ovo-1': 'Ovo de colher gourmet de Páscoa: casca de chocolate meio amargo cortada ao meio, recheada com brigadeiro cremoso e morangos, medalhão dourado de chocolate no topo, colher prateada ao lado, sobre toalha de linho creme.',
  'ovo-2': 'Ovo de colher de Páscoa inteiro de chocolate ao leite decorado com fios de chocolate branco, apoiado em uma tábua clara, com uma colher e pedacinhos de chocolate ao lado.',
  'ovo-ninho-1': 'Ovo de colher de Páscoa com recheio de leite ninho e morangos, casca de chocolate branco, colher ao lado, sobre toalha creme.',
  'ovo-trufado-1': 'Ovo de Páscoa trufado de chocolate ao leite cortado mostrando recheio de trufa cremosa, ao lado de metade do ovo e pedaços de chocolate, sobre superfície clara.',
  'brigadeiro-1': 'Brigadeiros gourmet de chocolate com granulado em forminhas douradas, empilhados numa travessa branca, close apetitoso.',
  'beijinho-1': 'Beijinhos de coco com cravo no topo, enrolados em coco ralado, em forminhas brancas numa travessa.',
  'macarons-1': 'Macarons coloridos (rosa, pistache, chocolate, baunilha) dispostos em fileira sobre superfície clara.',
  'cookies-1': 'Pilha de cookies com gotas de chocolate, um deles partido ao meio mostrando o interior macio e chocolate derretido.',
  'torta-limao-1': 'Torta de limão inteira com merengue maçaricado dourado, uma fatia retirada mostrando o creme cítrico, num prato claro.',
  'brownie-1': 'Brownies de chocolate com nozes cortados em quadrados e empilhados, casquinha crocante e interior úmido, em tábua de madeira clara.',
  'cheesecake-1': 'Fatia de cheesecake com calda de frutas vermelhas brilhante e algumas frutas frescas, num prato branco.',
  'bolo-pote-1': 'Dois bolos no pote de vidro com camadas de massa de chocolate e creme de ninho, com colher, cobertos de granulado e morango.',
  'cakepops-1': 'Cake pops cobertos de chocolate e granulado colorido em palitos, espetados em suporte branco, close apetitoso.',
  'caixa-presente-1': 'Caixa de presente rosa aberta com variedade de docinhos finos: brigadeiros, macarons, cookies e mini bolos, com fita dourada.',
};

const alvo = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(FOTOS);
const fila = alvo.filter((n) => FOTOS[n] && !fs.existsSync(path.join(dest, `ia-${n}.jpg`)));
console.log(`Gerando ${fila.length} foto(s)...`);

function gera(nome) {
  return new Promise((resolve) => {
    const dir = path.join(trabalho, nome); fs.mkdirSync(dir, { recursive: true });
    const prompt = `Use a ferramenta de geração de imagem para criar UMA foto. ${ESTILO} Assunto: ${FOTOS[nome]} Depois salve o arquivo gerado nesta pasta atual com o nome ${nome}.png e responda apenas "ok".`;
    const p = spawn('codex', ['exec', '--skip-git-repo-check', '-C', dir, '-s', 'workspace-write', '-'], { shell: true, stdio: ['pipe', 'pipe', 'pipe'] });
    p.stdin.end(prompt);
    let saida = ''; p.stdout.on('data', (d) => { saida += d; }); p.stderr.on('data', (d) => { saida += d; });
    const timer = setTimeout(() => p.kill(), 6 * 60 * 1000);
    p.on('close', async () => {
      clearTimeout(timer);
      const png = path.join(dir, `${nome}.png`);
      if (!fs.existsSync(png)) { console.log('FALHOU', nome, saida.slice(-300).replace(/\s+/g, ' ')); return resolve(false); }
      await sharp(png).resize(1254, 1254, { fit: 'cover' }).jpeg({ quality: 88 }).toFile(path.join(dest, `ia-${nome}.jpg`));
      console.log('ok', nome); resolve(true);
    });
  });
}
const CONC = 4; let i = 0;
await Promise.all(Array.from({ length: CONC }, async () => { while (i < fila.length) await gera(fila[i++]); }));
console.log('Fim.');
