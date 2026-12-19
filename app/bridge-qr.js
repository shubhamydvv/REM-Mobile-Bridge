// Minimal zero-dependency QR Code SVG generator (ISO/IEC 18004 Byte mode, EC Level L).
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  return a && b ? GF_EXP[GF_LOG[a] + GF_LOG[b]] : 0;
}

function rsPoly(ecCount) {
  let poly = [1];
  for (let i = 0; i < ecCount; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data, ecCount) {
  const gen = rsPoly(ecCount);
  const res = new Uint8Array(data.length + ecCount);
  res.set(data);
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef === 0) continue;
    for (let j = 0; j < gen.length; j++) res[i + j] ^= gfMul(gen[j], coef);
  }
  return res.slice(data.length);
}

// Version 1..10 specs for Error Correction Level L: [totalDataBytes, ecBytesPerBlock, blocks]
const VERSIONS = [
  null,
  [19, 7, 1],
  [34, 10, 1],
  [55, 15, 1],
  [80, 20, 1],
  [108, 26, 1],
  [136, 18, 2],
  [156, 20, 2],
  [194, 24, 2],
  [232, 30, 2],
  [274, 18, 4],
];

const ALIGNMENTS = [
  null,
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
];

function encodeCodewords(text) {
  const bytes = Buffer.from(text, "utf8");
  let ver = 1;
  while (ver < VERSIONS.length) {
    const cap = VERSIONS[ver][0];
    const headerBits = ver >= 10 ? 20 : 12;
    if (bytes.length * 8 + headerBits <= cap * 8) break;
    ver++;
  }
  if (ver >= VERSIONS.length)
    throw Error("QR payload exceeds supported version 10 capacity.");

  const [totalData, ecPerBlock, blocks] = VERSIONS[ver];
  const bits = [];
  const push = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  push(0b0100, 4); // Byte mode
  push(bytes.length, ver >= 10 ? 16 : 8);
  for (const b of bytes) push(b, 8);
  const maxBits = totalData * 8;
  for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
  while (bits.length % 8) bits.push(0);
  const padBytes = [0xec, 0x11];
  for (let i = 0; bits.length < maxBits; i++) push(padBytes[i % 2], 8);

  const dataBytes = new Uint8Array(totalData);
  for (let i = 0; i < totalData; i++) {
    let val = 0;
    for (let b = 0; b < 8; b++) val = (val << 1) | bits[i * 8 + b];
    dataBytes[i] = val;
  }

  const baseLen = Math.floor(totalData / blocks);
  const extraBlocks = totalData % blocks;
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (let b = 0; b < blocks; b++) {
    const len = baseLen + (b >= blocks - extraBlocks ? 1 : 0);
    const slice = dataBytes.subarray(offset, offset + len);
    dataBlocks.push(slice);
    ecBlocks.push(rsEncode(slice, ecPerBlock));
    offset += len;
  }

  const out = [];
  const maxDataLen = baseLen + (extraBlocks > 0 ? 1 : 0);
  for (let i = 0; i < maxDataLen; i++)
    for (const blk of dataBlocks) if (i < blk.length) out.push(blk[i]);
  for (let i = 0; i < ecPerBlock; i++)
    for (const blk of ecBlocks) out.push(blk[i]);
  return { ver, codewords: out };
}

function buildMatrix(ver, codewords) {
  const size = ver * 4 + 17;
  const grid = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
  const reserved = Array.from({ length: size }, () => new Uint8Array(size));

  const setFixed = (r, c, val) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      grid[r][c] = val;
      reserved[r][c] = 1;
    }
  };

  const placeFinder = (top, left) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const val =
          inBox &&
          (dr === 0 ||
            dr === 6 ||
            dc === 0 ||
            dc === 6 ||
            (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4))
            ? 1
            : 0;
        setFixed(top + dr, left + dc, val);
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  for (let i = 8; i < size - 8; i++) {
    setFixed(6, i, i % 2 === 0 ? 1 : 0);
    setFixed(i, 6, i % 2 === 0 ? 1 : 0);
  }
  setFixed(size - 8, 8, 1);

  const align = ALIGNMENTS[ver];
  for (const r of align) {
    for (const c of align) {
      if (reserved[r][c]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const val =
            Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0)
              ? 1
              : 0;
          setFixed(r + dr, c + dc, val);
        }
      }
    }
  }

  if (ver >= 7) {
    let d = ver << 12;
    for (let i = 5; i >= 0; i--) if ((d >>> (i + 12)) & 1) d ^= 0x1f25 << i;
    const bits = (ver << 12) | d;
    for (let i = 0; i < 18; i++) {
      const bit = (bits >>> i) & 1;
      const r = Math.floor(i / 3);
      const c = size - 11 + (i % 3);
      setFixed(r, c, bit);
      setFixed(c, r, bit);
    }
  }

  for (let i = 0; i < 9; i++) {
    if (!reserved[8][i]) reserved[8][i] = 1;
    if (!reserved[i][8]) reserved[i][8] = 1;
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][size - 1 - i] = 1;
    if (i < 7) reserved[size - 1 - i][8] = 1;
  }

  let bitIndex = 0;
  const totalBits = codewords.length * 8;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    const up = (((size - 1 - col) / 2) | 0) % 2 === 0;
    for (let step = 0; step < size; step++) {
      const r = up ? size - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = col - dx;
        if (reserved[r][c]) continue;
        const bit =
          bitIndex < totalBits
            ? (codewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1
            : 0;
        grid[r][c] = bit;
        bitIndex++;
      }
    }
  }

  return { size, grid, reserved };
}

function maskFn(mask, r, c) {
  switch (mask) {
    case 0:
      return (r + c) % 2 === 0;
    case 1:
      return r % 2 === 0;
    case 2:
      return c % 3 === 0;
    case 3:
      return (r + c) % 3 === 0;
    case 4:
      return ((r >>> 1) + ((c / 3) | 0)) % 2 === 0;
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    default:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
  }
}

function writeFormat(grid, size, mask) {
  // Format for EC Level L (01) + 3-bit mask + BCH(15,5) + XOR 0x5412
  let data = (0b01 << 3) | mask;
  let d = data << 10;
  for (let i = 4; i >= 0; i--) if ((d >>> (i + 10)) & 1) d ^= 0x537 << i;
  const bits = ((data << 10) | d) ^ 0x5412;
  const get = (i) => (bits >>> i) & 1;

  for (let i = 0; i <= 5; i++) grid[8][i] = get(14 - i);
  grid[8][7] = get(8);
  grid[8][8] = get(7);
  grid[7][8] = get(6);
  for (let i = 9; i <= 14; i++) grid[14 - i][8] = get(14 - i);

  for (let i = 0; i < 8; i++) grid[8][size - 1 - i] = get(i);
  for (let i = 0; i < 7; i++) grid[size - 1 - i][8] = get(14 - i);
}

function penalty(grid, size) {
  let score = 0;
  for (let r = 0; r < size; r++) {
    let run = 1;
    for (let c = 1; c < size; c++) {
      if (grid[r][c] === grid[r][c - 1]) run++;
      else {
        if (run >= 5) score += run - 2;
        run = 1;
      }
    }
    if (run >= 5) score += run - 2;
  }
  for (let c = 0; c < size; c++) {
    let run = 1;
    for (let r = 1; r < size; r++) {
      if (grid[r][c] === grid[r - 1][c]) run++;
      else {
        if (run >= 5) score += run - 2;
        run = 1;
      }
    }
    if (run >= 5) score += run - 2;
  }
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = grid[r][c];
      if (
        v === grid[r][c + 1] &&
        v === grid[r + 1][c] &&
        v === grid[r + 1][c + 1]
      )
        score += 3;
    }
  }
  return score;
}

function qrMatrix(text) {
  const { ver, codewords } = encodeCodewords(text);
  const { size, grid, reserved } = buildMatrix(ver, codewords);
  let bestMask = 0;
  let bestScore = Infinity;
  let bestGrid = null;

  for (let m = 0; m < 8; m++) {
    const candidate = grid.map((row) => Int8Array.from(row));
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!reserved[r][c] && maskFn(m, r, c)) candidate[r][c] ^= 1;
      }
    }
    writeFormat(candidate, size, m);
    const s = penalty(candidate, size);
    if (s < bestScore) {
      bestScore = s;
      bestMask = m;
      bestGrid = candidate;
    }
  }
  return { size, grid: bestGrid, mask: bestMask, version: ver };
}

function qrSvg(text, { margin = 3, fg = "#000000", bg = "#ffffff" } = {}) {
  const { size, grid } = qrMatrix(text);
  const full = size + margin * 2;
  let paths = "";
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c]) paths += `M${c + margin},${r + margin}h1v1h-1z`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${full} ${full}" shape-rendering="crispEdges"><rect width="${full}" height="${full}" fill="${bg}"/><path d="${paths}" fill="${fg}"/></svg>`;
}

module.exports = { qrMatrix, qrSvg };
