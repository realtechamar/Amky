// Lokaler QR-Code-Generator (ISO/IEC 18004, Byte-Modus, Fehlerkorrektur M, Versionen 1-10).
// Ohne externe Dienste, ohne CDN, laeuft komplett im Browser und in Node-Tests.
(function (root) {
  "use strict";

  // Version 1..10, Level M: [dataCodewords, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data, alignmentCenters]
  var SPECS = [
    null,
    [16, 10, 1, 16, 0, 0, []],
    [28, 16, 1, 28, 0, 0, [6, 18]],
    [44, 26, 1, 44, 0, 0, [6, 22]],
    [64, 18, 2, 32, 0, 0, [6, 26]],
    [86, 24, 2, 43, 0, 0, [6, 30]],
    [108, 16, 4, 27, 0, 0, [6, 34]],
    [124, 18, 4, 31, 0, 0, [6, 22, 38]],
    [154, 22, 2, 38, 2, 39, [6, 24, 42]],
    [182, 22, 3, 36, 2, 37, [6, 26, 46]],
    [216, 26, 4, 43, 1, 44, [6, 28, 50]],
  ];

  // GF(256) mit Primitivpolynom x^8 + x^4 + x^3 + x^2 + 1 (0x11d)
  var GF_EXP = new Uint8Array(512);
  var GF_LOG = new Uint8Array(256);
  (function initGf() {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (var j = 255; j < 512; j++) GF_EXP[j] = GF_EXP[j - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGenerator(degree) {
    var poly = [1];
    for (var i = 0; i < degree; i++) {
      var next = new Array(poly.length + 1).fill(0);
      var factor = GF_EXP[i];
      for (var j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsCompute(data, ecCount) {
    var gen = rsGenerator(ecCount);
    var rem = new Uint8Array(ecCount);
    for (var i = 0; i < data.length; i++) {
      var factor = data[i] ^ rem[0];
      for (var j = 0; j < ecCount - 1; j++) {
        rem[j] = rem[j + 1] ^ gfMul(gen[j + 1], factor);
      }
      rem[ecCount - 1] = gfMul(gen[ecCount], factor);
    }
    return rem;
  }

  function utf8Bytes(text) {
    if (typeof TextEncoder !== "undefined") return Array.from(new TextEncoder().encode(text));
    var out = [];
    for (var i = 0; i < text.length; i++) out.push(text.charCodeAt(i) & 0xff);
    return out;
  }

  function pickVersion(byteLen) {
    for (var v = 1; v < SPECS.length; v++) {
      var countBits = v >= 10 ? 16 : 8;
      var neededBits = 4 + countBits + byteLen * 8;
      if (neededBits <= SPECS[v][0] * 8) return v;
    }
    throw new Error("Text ist zu lang fuer QR-Version 1-10.");
  }

  function buildCodewords(bytes, version) {
    var spec = SPECS[version];
    var dataCap = spec[0];
    var ecPerBlock = spec[1];
    var g1Blocks = spec[2];
    var g1Data = spec[3];
    var g2Blocks = spec[4];
    var g2Data = spec[5];

    var bits = [];
    function pushBits(val, len) {
      for (var i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    }

    // Byte-Modus (0100) + Laenge + Nutzdaten
    pushBits(0b0100, 4);
    pushBits(bytes.length, version >= 10 ? 16 : 8);
    for (var i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);

    // Terminator (bis zu 4 Null-Bits) + Byte-Ausrichtung
    var capBits = dataCap * 8;
    var term = Math.min(4, capBits - bits.length);
    for (var t = 0; t < term; t++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    var data = [];
    for (var b = 0; b < bits.length; b += 8) {
      var byte = 0;
      for (var k = 0; k < 8; k++) byte = (byte << 1) | bits[b + k];
      data.push(byte);
    }
    var pad = [0xec, 0x11];
    var p = 0;
    while (data.length < dataCap) {
      data.push(pad[p]);
      p ^= 1;
    }

    // Bloecke aufteilen und Reed-Solomon-Fehlerkorrektur anhaengen
    var dataBlocks = [];
    var ecBlocks = [];
    var offset = 0;
    for (var b1 = 0; b1 < g1Blocks; b1++) {
      var blk1 = data.slice(offset, offset + g1Data);
      offset += g1Data;
      dataBlocks.push(blk1);
      ecBlocks.push(Array.from(rsCompute(blk1, ecPerBlock)));
    }
    for (var b2 = 0; b2 < g2Blocks; b2++) {
      var blk2 = data.slice(offset, offset + g2Data);
      offset += g2Data;
      dataBlocks.push(blk2);
      ecBlocks.push(Array.from(rsCompute(blk2, ecPerBlock)));
    }

    // Interleaving (Daten-Codewoerter, dann EC-Codewoerter)
    var codewords = [];
    var maxData = Math.max(g1Data, g2Data);
    for (var di = 0; di < maxData; di++) {
      for (var bi = 0; bi < dataBlocks.length; bi++) {
        if (di < dataBlocks[bi].length) codewords.push(dataBlocks[bi][di]);
      }
    }
    for (var ei = 0; ei < ecPerBlock; ei++) {
      for (var bj = 0; bj < ecBlocks.length; bj++) {
        codewords.push(ecBlocks[bj][ei]);
      }
    }
    return { codewords: codewords, dataBlocks: dataBlocks, ecBlocks: ecBlocks };
  }

  function formatBits(mask) {
    // EC-Level M = 00, Maske = 3 Bits -> BCH(15, 5) mit Generator 0x537, XOR-Maske 0x5412
    var data = (0b00 << 3) | mask;
    var rem = data;
    for (var i = 0; i < 10; i++) {
      rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    }
    return ((data << 10) | rem) ^ 0x5412;
  }

  function versionBits(version) {
    // BCH(18, 6) mit Generator 0x1f25 fuer Version >= 7
    var rem = version;
    for (var i = 0; i < 12; i++) {
      rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    }
    return (version << 12) | rem;
  }

  function maskAt(mask, r, c) {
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

  function makeFunctionGrid(version) {
    var size = version * 4 + 17;
    var modules = Array.from({ length: size }, function () { return new Array(size).fill(false); });
    var isFunc = Array.from({ length: size }, function () { return new Array(size).fill(false); });

    function setFunc(r, c, dark) {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      modules[r][c] = dark;
      isFunc[r][c] = true;
    }

    function drawFinder(top, left) {
      for (var dr = -1; dr <= 7; dr++) {
        for (var dc = -1; dc <= 7; dc++) {
          var r = top + dr;
          var c = left + dc;
          if (r < 0 || c < 0 || r >= size || c >= size) continue;
          var inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          var border = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          var center = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          setFunc(r, c, inOuter && (border || center));
        }
      }
    }

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing-Muster
    for (var i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    // Alignment-Muster
    var centers = SPECS[version][6];
    for (var ai = 0; ai < centers.length; ai++) {
      for (var aj = 0; aj < centers.length; aj++) {
        var cr = centers[ai];
        var cc = centers[aj];
        if (isFunc[cr][cc]) continue;
        for (var dr = -2; dr <= 2; dr++) {
          for (var dc = -2; dc <= 2; dc++) {
            var dist = Math.max(Math.abs(dr), Math.abs(dc));
            setFunc(cr + dr, cc + dc, dist !== 1);
          }
        }
      }
    }

    // Format-Bereiche reservieren + fester dunkler Punkt
    for (var f = 0; f <= 8; f++) {
      if (f !== 6) {
        setFunc(8, f, false);
        setFunc(f, 8, false);
      }
    }
    for (var f2 = 0; f2 < 8; f2++) {
      setFunc(8, size - 1 - f2, false);
      if (f2 < 7) setFunc(size - 1 - f2, 8, false);
    }
    setFunc(size - 8, 8, true);

    // Versionsinfo bei Version >= 7
    if (version >= 7) {
      var vbits = versionBits(version);
      for (var k = 0; k < 18; k++) {
        var dark = ((vbits >>> k) & 1) === 1;
        var a = Math.floor(k / 3);
        var b = size - 11 + (k % 3);
        setFunc(a, b, dark);
        setFunc(b, a, dark);
      }
    }

    return { size: size, modules: modules, isFunc: isFunc };
  }

  function applyFormat(modules, size, mask) {
    var bits = formatBits(mask);
    var tlCols = [0, 1, 2, 3, 4, 5, 7, 8];
    var tlRows = [7, 5, 4, 3, 2, 1, 0];
    for (var i = 0; i < 8; i++) {
      var dark = ((bits >>> (14 - i)) & 1) === 1;
      modules[8][tlCols[i]] = dark;
      if (i < 7) modules[size - 1 - i][8] = dark;
      else modules[8][size - 8] = dark;
    }
    for (var j = 0; j < 7; j++) {
      var dark2 = ((bits >>> (6 - j)) & 1) === 1;
      modules[tlRows[j]][8] = dark2;
      modules[8][size - 7 + j] = dark2;
    }
  }

  function placeData(modules, isFunc, size, codewords) {
    var bitIdx = 0;
    var totalBits = codewords.length * 8;
    var upward = true;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var step = 0; step < size; step++) {
        var r = upward ? size - 1 - step : step;
        for (var dx = 0; dx < 2; dx++) {
          var c = right - dx;
          if (isFunc[r][c]) continue;
          var bit = false;
          if (bitIdx < totalBits) {
            bit = ((codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) === 1;
            bitIdx++;
          }
          modules[r][c] = bit;
        }
      }
      upward = !upward;
    }
  }

  function penaltyScore(m) {
    var n = m.length;
    var score = 0;
    // Regel 1: Reihen/Spalten gleicher Farbe
    for (var i = 0; i < n; i++) {
      var runR = 1;
      var runC = 1;
      for (var j = 1; j < n; j++) {
        if (m[i][j] === m[i][j - 1]) {
          runR++;
          if (runR === 5) score += 3;
          else if (runR > 5) score += 1;
        } else runR = 1;

        if (m[j][i] === m[j - 1][i]) {
          runC++;
          if (runC === 5) score += 3;
          else if (runC > 5) score += 1;
        } else runC = 1;
      }
    }
    // Regel 2: 2x2 Bloecke
    for (var r = 0; r < n - 1; r++) {
      for (var c = 0; c < n - 1; c++) {
        var v = m[r][c];
        if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) score += 3;
      }
    }
    // Regel 4: Verhaeltnis dunkel/hell
    var dark = 0;
    for (var r2 = 0; r2 < n; r2++) {
      for (var c2 = 0; c2 < n; c2++) if (m[r2][c2]) dark++;
    }
    var ratio = Math.abs((dark * 100) / (n * n) - 50);
    score += Math.floor(ratio / 5) * 10;
    return score;
  }

  function encodeQr(text) {
    var bytes = utf8Bytes(text);
    var version = pickVersion(bytes.length);
    var built = buildCodewords(bytes, version);
    var base = makeFunctionGrid(version);
    placeData(base.modules, base.isFunc, base.size, built.codewords);

    var bestMask = 0;
    var bestScore = Infinity;
    var bestModules = null;

    for (var mask = 0; mask < 8; mask++) {
      var candidate = base.modules.map(function (row) { return row.slice(); });
      for (var r = 0; r < base.size; r++) {
        for (var c = 0; c < base.size; c++) {
          if (!base.isFunc[r][c] && maskAt(mask, r, c)) {
            candidate[r][c] = !candidate[r][c];
          }
        }
      }
      applyFormat(candidate, base.size, mask);
      var s = penaltyScore(candidate);
      if (s < bestScore) {
        bestScore = s;
        bestMask = mask;
        bestModules = candidate;
      }
    }

    return {
      version: version,
      size: base.size,
      mask: bestMask,
      modules: bestModules,
      dataBlocks: built.dataBlocks,
      ecBlocks: built.ecBlocks,
    };
  }

  function createQrSvgElement(doc, text, ariaLabel) {
    var qr = encodeQr(text);
    var quiet = 4;
    var dim = qr.size + quiet * 2;
    var ns = "http://www.w3.org/2000/svg";
    var svg = doc.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 " + dim + " " + dim);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", ariaLabel);
    svg.setAttribute("shape-rendering", "crispEdges");

    var bg = doc.createElementNS(ns, "rect");
    bg.setAttribute("width", String(dim));
    bg.setAttribute("height", String(dim));
    bg.setAttribute("fill", "#ffffff");
    svg.appendChild(bg);

    var parts = [];
    for (var r = 0; r < qr.size; r++) {
      for (var c = 0; c < qr.size; c++) {
        if (qr.modules[r][c]) {
          parts.push("M" + (c + quiet) + " " + (r + quiet) + "h1v1h-1z");
        }
      }
    }
    var path = doc.createElementNS(ns, "path");
    path.setAttribute("d", parts.join(""));
    path.setAttribute("fill", "#1f1416");
    svg.appendChild(path);
    return svg;
  }

  var api = {
    encodeQr: encodeQr,
    createQrSvgElement: createQrSvgElement,
    _internal: { gfMul: gfMul, rsCompute: rsCompute, formatBits: formatBits },
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.AmkyQr = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
