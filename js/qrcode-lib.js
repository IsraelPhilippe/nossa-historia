/* ==========================================================================
   QR Code Generator Puro em JavaScript (ISO/IEC 18004 — Nível M, Versões 1–10)
   100% offline, zero dependências externas, gera matriz booleana, SVG e Canvas.
   ========================================================================== */

(function (global) {
  'use strict';

  // Tabelas oficiais ISO/IEC 18004 para Nível de Correção M (15%) — Versões 1 a 10
  // Cada entrada: [totalCodewords, ecPerBlock, [[numBlocks, dataPerBlock], ...], alignmentCenters, versionBits]
  const VERSION_SPECS = {
    1:  [26,  10, [[1, 16]],           [],           0],
    2:  [44,  16, [[1, 28]],           [6, 18],      0],
    3:  [70,  26, [[1, 44]],           [6, 22],      0],
    4:  [100, 18, [[2, 32]],           [6, 26],      0],
    5:  [134, 24, [[2, 43]],           [6, 30],      0],
    6:  [172, 16, [[4, 27]],           [6, 34],      0],
    7:  [196, 18, [[4, 31]],           [6, 22, 38],  0x07C94],
    8:  [242, 22, [[2, 38], [2, 39]],  [6, 24, 42],  0x085BC],
    9:  [292, 22, [[3, 36], [2, 37]],  [6, 26, 46],  0x09A99],
    10: [346, 26, [[4, 43], [1, 44]],  [6, 28, 50],  0x0A4D3]
  };

  // Format info (EC Level M = 00) já com BCH(15,5) e XOR 0x5412 para máscaras 0..7
  const FORMAT_INFO_M = [
    0x5412, 0x5125, 0x5E7C, 0x5B4B,
    0x45F9, 0x40CE, 0x4F97, 0x4AA0
  ];

  // Aritmética em GF(256) com polinômio primitivo 0x11D
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11D;
    }
    for (let i = 255; i < 512; i++) {
      GF_EXP[i] = GF_EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsComputeRemainder(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const rem = new Uint8Array(ecLen);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ rem[0];
      rem.copyWithin(0, 1);
      rem[ecLen - 1] = 0;
      if (factor !== 0) {
        for (let j = 0; j < ecLen; j++) {
          rem[j] ^= gfMul(gen[j + 1], factor);
        }
      }
    }
    return rem;
  }

  function toUtf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return Array.from(new TextEncoder().encode(str));
    }
    const bytes = [];
    const encoded = unescape(encodeURIComponent(str));
    for (let i = 0; i < encoded.length; i++) {
      bytes.push(encoded.charCodeAt(i));
    }
    return bytes;
  }

  function getDataCapacity(version) {
    const groups = VERSION_SPECS[version][2];
    return groups.reduce((acc, [count, size]) => acc + count * size, 0);
  }

  function selectVersion(byteLen) {
    for (let v = 1; v <= 10; v++) {
      const capBits = getDataCapacity(v) * 8;
      const countBits = v <= 9 ? 8 : 16;
      const neededBits = 4 + countBits + byteLen * 8;
      if (neededBits <= capBits) {
        return v;
      }
    }
    throw new Error('O endereço é muito longo para a versão suportada do QR Code (máx. ~213 caracteres).');
  }

  function encodeDataCodewords(bytes, version) {
    const capBytes = getDataCapacity(version);
    const capBits = capBytes * 8;
    const bits = [];

    function pushBits(val, len) {
      for (let i = len - 1; i >= 0; i--) {
        bits.push((val >>> i) & 1);
      }
    }

    // Modo Byte = 0100
    pushBits(0b0100, 4);
    pushBits(bytes.length, version <= 9 ? 8 : 16);
    for (const b of bytes) {
      pushBits(b, 8);
    }

    // Terminador (até 4 zeros)
    const termLen = Math.min(4, capBits - bits.length);
    pushBits(0, termLen);

    // Alinha para múltiplo de 8
    while (bits.length % 8 !== 0) {
      bits.push(0);
    }

    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byte = 0;
      for (let b = 0; b < 8; b++) {
        byte = (byte << 1) | bits[i + b];
      }
      codewords.push(byte);
    }

    // Padding padrão 0xEC, 0x11
    const padBytes = [0xEC, 0x11];
    let padIdx = 0;
    while (codewords.length < capBytes) {
      codewords.push(padBytes[padIdx]);
      padIdx ^= 1;
    }

    return codewords;
  }

  function interleaveBlocks(dataCodewords, version) {
    const [, ecPerBlock, groups] = VERSION_SPECS[version];
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;

    for (const [numBlocks, blockDataLen] of groups) {
      for (let b = 0; b < numBlocks; b++) {
        const slice = dataCodewords.slice(offset, offset + blockDataLen);
        offset += blockDataLen;
        dataBlocks.push(slice);
        ecBlocks.push(rsComputeRemainder(slice, ecPerBlock));
      }
    }

    const finalCodewords = [];
    const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
    for (let i = 0; i < maxDataLen; i++) {
      for (const blk of dataBlocks) {
        if (i < blk.length) finalCodewords.push(blk[i]);
      }
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (const ec of ecBlocks) {
        finalCodewords.push(ec[i]);
      }
    }

    return finalCodewords;
  }

  function buildBaseMatrix(version) {
    const size = version * 4 + 17;
    const modules = Array.from({ length: size }, () => new Array(size).fill(false));
    const isFunction = Array.from({ length: size }, () => new Array(size).fill(false));

    function setFn(r, c, dark) {
      if (r >= 0 && r < size && c >= 0 && c < size) {
        modules[r][c] = dark;
        isFunction[r][c] = true;
      }
    }

    // Padrões localizadores (Finder Patterns) + separadores
    function drawFinder(top, left) {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const rr = top + r;
          const cc = left + c;
          if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
          const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
          const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          setFn(rr, cc, inOuter && (isBorder || isCenter));
        }
      }
    }

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Padrões de sincronismo (Timing Patterns)
    for (let i = 8; i < size - 8; i++) {
      const dark = i % 2 === 0;
      setFn(6, i, dark);
      setFn(i, 6, dark);
    }

    // Padrões de alinhamento (Alignment Patterns)
    const centers = VERSION_SPECS[version][3];
    for (const r of centers) {
      for (const c of centers) {
        if (isFunction[r][c]) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dist = Math.max(Math.abs(dr), Math.abs(dc));
            setFn(r + dr, c + dc, dist === 0 || dist === 2);
          }
        }
      }
    }

    // Reserva áreas de Format Info e Módulo Escuro
    for (let i = 0; i <= 8; i++) {
      if (!isFunction[8][i]) setFn(8, i, false);
      if (!isFunction[i][8]) setFn(i, 8, false);
    }
    for (let i = size - 8; i < size; i++) {
      setFn(8, i, false);
      setFn(i, 8, false);
    }
    setFn(size - 8, 8, true); // Dark module

    // Informação de Versão (Versões >= 7)
    const verBits = VERSION_SPECS[version][4];
    if (verBits !== 0) {
      for (let i = 0; i < 18; i++) {
        const dark = ((verBits >>> i) & 1) === 1;
        const a = Math.floor(i / 3);
        const b = size - 11 + (i % 3);
        setFn(a, b, dark);
        setFn(b, a, dark);
      }
    }

    return { size, modules, isFunction };
  }

  function placeDataBits(base, finalCodewords) {
    const { size, modules, isFunction } = base;
    let bitIdx = 0;
    const totalBits = finalCodewords.length * 8;
    let upward = true;

    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5; // Pula coluna de timing

      for (let step = 0; step < size; step++) {
        const r = upward ? size - 1 - step : step;
        for (let colOffset = 0; colOffset < 2; colOffset++) {
          const c = right - colOffset;
          if (!isFunction[r][c]) {
            let dark = false;
            if (bitIdx < totalBits) {
              const byteVal = finalCodewords[bitIdx >>> 3];
              dark = ((byteVal >>> (7 - (bitIdx & 7))) & 1) === 1;
              bitIdx++;
            }
            modules[r][c] = dark;
          }
        }
      }
      upward = !upward;
    }
  }

  function maskCondition(mask, r, c) {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return false;
    }
  }

  function applyFormatInfo(modules, mask) {
    const size = modules.length;
    const fmt = FORMAT_INFO_M[mask];

    for (let i = 0; i < 15; i++) {
      const dark = ((fmt >>> i) & 1) === 1;

      // Cópia 1 (ao redor do finder superior esquerdo)
      if (i < 6) {
        modules[i][8] = dark;
      } else if (i < 8) {
        modules[i + 1][8] = dark;
      } else {
        modules[size - 15 + i][8] = dark;
      }

      // Cópia 2 (horizontal)
      if (i < 8) {
        modules[8][size - 1 - i] = dark;
      } else if (i < 9) {
        modules[8][15 - i] = dark;
      } else {
        modules[8][14 - i] = dark;
      }
    }
  }

  function calculatePenalty(modules) {
    const size = modules.length;
    let penalty = 0;

    // Regra 1: 5+ módulos consecutivos da mesma cor
    for (let r = 0; r < size; r++) {
      let runColor = modules[r][0];
      let runLen = 1;
      for (let c = 1; c < size; c++) {
        if (modules[r][c] === runColor) {
          runLen++;
        } else {
          if (runLen >= 5) penalty += 3 + (runLen - 5);
          runColor = modules[r][c];
          runLen = 1;
        }
      }
      if (runLen >= 5) penalty += 3 + (runLen - 5);
    }
    for (let c = 0; c < size; c++) {
      let runColor = modules[0][c];
      let runLen = 1;
      for (let r = 1; r < size; r++) {
        if (modules[r][c] === runColor) {
          runLen++;
        } else {
          if (runLen >= 5) penalty += 3 + (runLen - 5);
          runColor = modules[r][c];
          runLen = 1;
        }
      }
      if (runLen >= 5) penalty += 3 + (runLen - 5);
    }

    // Regra 2: blocos 2x2 da mesma cor
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const v = modules[r][c];
        if (v === modules[r][c + 1] && v === modules[r + 1][c] && v === modules[r + 1][c + 1]) {
          penalty += 3;
        }
      }
    }

    // Regra 3: padrão finder-like 1:1:3:1:1
    const p1 = [true, false, true, true, true, false, true, false, false, false, false];
    const p2 = [false, false, false, false, true, false, true, true, true, false, true];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c <= size - 11; c++) {
        let m1 = true;
        let m2 = true;
        for (let k = 0; k < 11; k++) {
          if (modules[r][c + k] !== p1[k]) m1 = false;
          if (modules[r][c + k] !== p2[k]) m2 = false;
        }
        if (m1 || m2) penalty += 40;
      }
    }
    for (let c = 0; c < size; c++) {
      for (let r = 0; r <= size - 11; r++) {
        let m1 = true;
        let m2 = true;
        for (let k = 0; k < 11; k++) {
          if (modules[r + k][c] !== p1[k]) m1 = false;
          if (modules[r + k][c] !== p2[k]) m2 = false;
        }
        if (m1 || m2) penalty += 40;
      }
    }

    // Regra 4: proporção escuro/claro
    let darkCount = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (modules[r][c]) darkCount++;
      }
    }
    const pct = (darkCount * 100) / (size * size);
    const k = Math.floor(Math.abs(pct - 50) / 5);
    penalty += k * 10;

    return penalty;
  }

  function generate(text) {
    const bytes = toUtf8Bytes(String(text || ''));
    const version = selectVersion(bytes.length);
    const dataCw = encodeDataCodewords(bytes, version);
    const finalCw = interleaveBlocks(dataCw, version);
    const base = buildBaseMatrix(version);
    placeDataBits(base, finalCw);

    let bestMask = 0;
    let bestPenalty = Infinity;
    let bestMatrix = null;

    for (let mask = 0; mask < 8; mask++) {
      const candidate = base.modules.map((row, r) =>
        row.map((val, c) => (!base.isFunction[r][c] && maskCondition(mask, r, c) ? !val : val))
      );
      applyFormatInfo(candidate, mask);
      const pen = calculatePenalty(candidate);
      if (pen < bestPenalty) {
        bestPenalty = pen;
        bestMask = mask;
        bestMatrix = candidate;
      }
    }

    return {
      version,
      mask: bestMask,
      size: base.size,
      modules: bestMatrix
    };
  }

  function toSVG(qr, options) {
    const opts = Object.assign(
      { margin: 4, darkColor: '#3B101C', lightColor: '#FFFBF5', pixelSize: 8 },
      options
    );
    const total = qr.size + opts.margin * 2;
    const dim = total * opts.pixelSize;
    const rects = [];

    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.modules[r][c]) {
          rects.push(
            `<rect x="${c + opts.margin}" y="${r + opts.margin}" width="1" height="1"/>`
          );
        }
      }
    }

    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${dim}" height="${dim}" shape-rendering="crispEdges">` +
      `<rect width="${total}" height="${total}" fill="${opts.lightColor}"/>` +
      `<g fill="${opts.darkColor}">${rects.join('')}</g>` +
      `</svg>`
    );
  }

  function drawToCanvas(canvas, qr, options) {
    const opts = Object.assign(
      { margin: 4, darkColor: '#3B101C', lightColor: '#FFFBF5', sizePx: 720 },
      options
    );
    const total = qr.size + opts.margin * 2;
    const scale = Math.max(2, Math.floor(opts.sizePx / total));
    const finalSize = total * scale;

    canvas.width = finalSize;
    canvas.height = finalSize;

    const ctx = canvas.getContext('2d');
    ctx.fillStyle = opts.lightColor;
    ctx.fillRect(0, 0, finalSize, finalSize);

    ctx.fillStyle = opts.darkColor;
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.modules[r][c]) {
          ctx.fillRect((c + opts.margin) * scale, (r + opts.margin) * scale, scale, scale);
        }
      }
    }
  }

  const SimpleQR = { generate, toSVG, drawToCanvas };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = SimpleQR;
  } else {
    global.SimpleQR = SimpleQR;
  }
})(typeof window !== 'undefined' ? window : globalThis);
