// Gera ícones PNG provisórios (quadrado escuro com um bloco claro) sem
// dependências. Rode com: node scripts/gerar-icones.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const FUNDO = [0x1f, 0x29, 0x37];
const MARCA = [0xf2, 0xf2, 0xee];

const TABELA_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = TABELA_CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function bloco(tipo, dados) {
  const tam = Buffer.alloc(4);
  tam.writeUInt32BE(dados.length);
  const corpo = Buffer.concat([Buffer.from(tipo, "ascii"), dados]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(corpo));
  return Buffer.concat([tam, corpo, crc]);
}

function png(lado, margemMarca) {
  const linhas = [];
  const ini = Math.round(lado * margemMarca);
  const fim = lado - ini;
  for (let y = 0; y < lado; y++) {
    const linha = Buffer.alloc(1 + lado * 3);
    for (let x = 0; x < lado; x++) {
      // Barras de cima e de baixo + haste: um "I" (de IAX).
      const barraH = y >= ini && y < ini + (fim - ini) * 0.22 && x >= ini && x < fim;
      const barraV = x >= lado * 0.42 && x < lado * 0.58 && y >= ini && y < fim;
      const barraB = y < fim && y >= fim - (fim - ini) * 0.22 && x >= ini && x < fim;
      const cor = barraH || barraV || barraB ? MARCA : FUNDO;
      linha.set(cor, 1 + x * 3);
    }
    linhas.push(linha);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(lado, 0);
  ihdr.writeUInt32BE(lado, 4);
  ihdr.set([8, 2, 0, 0, 0], 8); // 8 bits, RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloco("IHDR", ihdr),
    bloco("IDAT", deflateSync(Buffer.concat(linhas), { level: 9 })),
    bloco("IEND", Buffer.alloc(0)),
  ]);
}

mkdirSync("public/icons", { recursive: true });
writeFileSync("public/icons/icon-192.png", png(192, 0.22));
writeFileSync("public/icons/icon-512.png", png(512, 0.22));
// Maskable: a marca fica dentro da zona segura (80% central).
writeFileSync("public/icons/icon-maskable-512.png", png(512, 0.3));
writeFileSync("public/icons/apple-touch-icon.png", png(180, 0.22));
console.log("Ícones gerados em public/icons/");
