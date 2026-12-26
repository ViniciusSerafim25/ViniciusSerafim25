// Desenha imagens/cometa.svg com as contribuições públicas do perfil.
// Uso: node cometa/gerar.mjs [usuário]
import { readFile, writeFile } from "node:fs/promises";

const usuario = process.argv[2] ?? "ViniciusSerafim25";
const letras = JSON.parse(await readFile(new URL("letras.json", import.meta.url)));
const n = (v) => +v.toFixed(1);

// ---------- dados
const resposta = await fetch(`https://github.com/users/${usuario}/contributions`);
if (!resposta.ok) throw new Error(`O GitHub respondeu ${resposta.status}`);
const pagina = await resposta.text();
const dias = [...pagina.matchAll(/<td[^>]*data-date="([\d-]+)"[^>]*data-level="(\d)"/g)]
  .map(([, data, nivel]) => ({ data, nivel: +nivel }))
  .sort((a, b) => a.data.localeCompare(b.data));
const total = pagina.match(/([\d,]+)\s+contributions?\s+in the last year/)?.[1].replace(",", "");
// Se a página do GitHub mudar, é melhor falhar e manter o desenho anterior.
if (dias.length < 300 || !total) throw new Error("Não consegui ler as contribuições");

// Mostra desde a primeira semana com atividade: no mínimo 18 semanas, no máximo 53.
const semana = (data) => Math.floor((Date.parse(data) / 864e5 + 4) / 7);
const ultima = semana(dias.at(-1).data);
const primeira = semana(dias.find((d) => d.nivel)?.data ?? dias.at(-1).data);
const semanas = Math.min(53, Math.max(18, ultima - primeira + 2));
const passo = Math.min(43, 790 / semanas);
const lado = passo * 0.8;
const x0 = 1250 - semanas * passo;
const y0 = 180 - 3.5 * passo;
const celulas = dias
  .map((d) => ({ ...d, coluna: semana(d.data) - ultima + semanas - 1, linha: new Date(d.data).getUTCDay() }))
  .filter((d) => d.coluna >= 0)
  .map((d) => ({ ...d, x: x0 + (d.coluna + 0.5) * passo, y: y0 + (d.linha + 0.5) * passo }));

// ---------- caminho: em cada semana, começa pela ponta mais perto de onde o cometa está
const ativas = [];
for (let coluna = 0; coluna < semanas; coluna++) {
  const dias = celulas.filter((c) => c.nivel && c.coluna === coluna);
  if (!dias.length) continue;
  const linha = ativas.at(-1)?.linha ?? 3;
  if (Math.abs(dias.at(-1).linha - linha) < Math.abs(dias[0].linha - linha)) dias.reverse();
  ativas.push(...dias);
}
const inicio = ativas[0]?.x ?? 1250;
const embalo = [];
for (let x = x0 - passo, i = 0; x < inicio - passo * 1.5; x += passo * 3, i++) embalo.push({ x, y: 180 + (i % 2 ? 1 : -1) * passo * 2 });
const pontos = [{ x: -80, y: 330 }, { x: 230, y: 292 }, ...embalo, ...ativas, { x: 1310, y: 60 }, { x: 1400, y: 20 }];
let caminho = `M${n(pontos[0].x)} ${n(pontos[0].y)}`;
let andado = 0;
const chegada = new Map();
for (let i = 0; i < pontos.length - 1; i++) {
  const [a, b, c, d] = [pontos[i - 1] ?? pontos[i], pontos[i], pontos[i + 1], pontos[i + 2] ?? pontos[i + 1]];
  const p1 = { x: b.x + (c.x - a.x) / 6, y: b.y + (c.y - a.y) / 6 };
  const p2 = { x: c.x - (d.x - b.x) / 6, y: c.y - (d.y - b.y) / 6 };
  caminho += `C${n(p1.x)} ${n(p1.y)} ${n(p2.x)} ${n(p2.y)} ${n(c.x)} ${n(c.y)}`;
  let antes = b;
  for (let t = 0.05; t < 1.001; t += 0.05) {
    const u = 1 - t;
    const em = (k) => u ** 3 * b[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t ** 3 * c[k];
    const agora = { x: em("x"), y: em("y") };
    andado += Math.hypot(agora.x - antes.x, agora.y - antes.y);
    antes = agora;
  }
  chegada.set(c, andado);
}
const viagem = Math.min(16, Math.max(7, andado / 330)); // segundos
const ciclo = viagem + 2.5;

// ---------- desenho
const CORES = ["#1a1330", "#4c1d95", "#6d28d9", "#8b5cf6", "#b794ff"];
const quadrado = (c, extra) => `<rect x="${n(c.x - lado / 2)}" y="${n(c.y - lado / 2)}" width="${n(lado)}" height="${n(lado)}" rx="${n(lado * 0.26)}" ${extra}/>`;
const grade = celulas.map((c) => quadrado(c, `fill="${CORES[c.nivel]}"`)).join("");
const brilhos = ativas
  .map((c) => quadrado(c, `class="b" fill="#f5d0fe" style="animation-delay:${((chegada.get(c) / andado) * viagem).toFixed(2)}s"`))
  .join("");
const cauda = Array.from({ length: 22 }, (_, i) => {
  const f = 1 - i / 22;
  return `<circle class="c" r="${n(11 * f + 1)}" fill="${i < 3 ? "#fff" : i < 9 ? "#f0abfc" : "#a855f7"}" opacity="${(f * f).toFixed(2)}" style="animation-delay:${(i * 0.028).toFixed(3)}s"/>`;
}).reverse().join("");
let semente = 11;
const sorte = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
const estrelas = Array.from({ length: 90 }, () => `<circle cx="${n(sorte() * 1280)}" cy="${n(sorte() * 360)}" r="${n(0.5 + sorte() * 1.1)}" opacity="${(0.15 + sorte() * 0.5).toFixed(2)}"/>`).join("");
let x = 44;
const numero = [...total].map((a) => {
  const l = letras.numeros[a];
  const g = `<path transform="translate(${n(x)} 180)" d="${l.d}" fill="url(#t)"/>`;
  x += l.larg - 3;
  return g;
}).join("");

await writeFile(new URL("../imagens/cometa.svg", import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 360" role="img" aria-label="${total} contribuições no último ano. Um cometa roxo acende os dias com atividade."><style>
.c{offset-path:path("${caminho}");offset-rotate:0deg;offset-distance:0%;animation:c ${n(ciclo)}s linear infinite both}@keyframes c{0%{offset-distance:0%}${n((viagem / ciclo) * 100)}%,100%{offset-distance:100%}}
.b{opacity:0;transform-box:fill-box;transform-origin:center;animation:b ${n(ciclo)}s ease-out infinite}@keyframes b{0%{opacity:0;transform:scale(1)}1.5%{opacity:1;transform:scale(1.35)}14%{opacity:.35;transform:scale(1)}30%,100%{opacity:0;transform:scale(1)}}
@media(prefers-reduced-motion:reduce){*{animation:none!important}.c{display:none}}</style><defs><linearGradient id="t" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="260" y2="0"><stop stop-color="#c4b5fd"/><stop offset="1" stop-color="#e879f9"/></linearGradient><radialGradient id="h"><stop stop-color="#7c3aed" stop-opacity=".34"/><stop offset="1" stop-color="#7c3aed" stop-opacity="0"/></radialGradient><clipPath id="r"><rect width="1280" height="360" rx="24"/></clipPath></defs>
<g clip-path="url(#r)"><rect width="1280" height="360" fill="#0a0614"/><g fill="#fff">${estrelas}</g><ellipse cx="180" cy="160" rx="420" ry="240" fill="url(#h)"/>
${numero}<path transform="translate(50 226)" d="${letras.linha1}" fill="#f5f3fa"/><path transform="translate(50 266)" d="${letras.linha2}" fill="#a7a1b5"/>
${grade}${brilhos}${cauda}</g></svg>
`);
console.log(`${total} contribuições, ${ativas.length} dias com atividade, ${semanas} semanas, ciclo de ${n(ciclo)}s`);
