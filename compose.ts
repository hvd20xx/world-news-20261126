import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateSync, inflateSync } from "node:zlib";

const CANVAS_SIZE = 1024;
const MAX_BYTES = 1_048_576;
const ASSET_DIR = "C:\\Users\\Windows\\.gemini\\antigravity\\brain\\3018fbad-8dab-463d-a643-c825862089ba";
const OUTPUT_PNG = join(import.meta.dirname, "entry.png");

interface StoryCard {
  id: string;
  tag: string;
  tagColor: string;
  region: string;
  assetFile: string;
  objectPos: string;
  headline: string;
  summary: string;
  extra: string;
}

const HERO_ASSET = "01_trade_tariffs_1795699901536.jpg";

const MIDDLE_STORIES: StoryCard[] = [
  {
    id: "2",
    tag: "2 · CLIMATE DIPLOMACY",
    tagColor: "#b91c1c",
    region: "ANTALYA, TÜRKIYE",
    assetFile: "02_cop31_collapse_1795699911667.jpg",
    objectPos: "center 48%",
    headline: "COP31 Collapses Without Deal After 50-Hour Overtime",
    summary:
      "EU and small island states walk out over a draft omitting fossil-fuel phase-out language while OPEC blames Brussels.",
    extra: "ALSO: Australia warns 2035 climate target off track",
  },
  {
    id: "3",
    tag: "3 · EUROPE & UK DEFENSE",
    tagColor: "#1d4ed8",
    region: "BRUSSELS · LONDON",
    assetFile: "03_europe_uk_sub_1795699923350.jpg",
    objectPos: "center 45%",
    headline: "EU Budget Summit Deadlocks; UK Signs £8B Sub Pact",
    summary:
      "PM Meloni says EU leaders remain 'light-years apart' on budget; Britain awards £8B Babcock nuclear submarine upgrade.",
    extra: "UK & RU: BBC probe · Myanmar sanctions · RU defense hike",
  },
  {
    id: "4",
    tag: "4 · ORBIT & AI RACE",
    tagColor: "#0f766e",
    region: "ORBIT · D.C. · NEW DELHI",
    assetFile: "04_space_ai_orbit_1795699934036.jpg",
    objectPos: "center 18%",
    headline: "FCC Clears 1M SpaceX AI Satellites; Tiangong & Chariot-1",
    summary:
      "FCC backs orbital AI data centers as Musk pledges $18B US child share gift; Pakistani astronaut speaks from Tiangong.",
    extra: "GLOBAL AI: India unveils Chariot-1 as US chip curbs bite",
  },
];

const BOTTOM_STORIES: StoryCard[] = [
  {
    id: "5",
    tag: "5 · ASIA-PACIFIC",
    tagColor: "#c2410c",
    region: "BANGKOK · KYOTO · INDIA",
    assetFile: "05_asia_bangkok_kyoto_1795699970950.jpg",
    objectPos: "center 45%",
    headline: "Bangkok Refinery Blast; ASEAN+3 Payment Link",
    summary:
      "Bangchak oil blaze injures 7 in Phra Khanong; ASEAN+3 central banks link cross-border digital payments in Kyoto.",
    extra: "ASIA: India 77th Constitution Day · Seoul-Tokyo talks",
  },
  {
    id: "6",
    tag: "6 · AFRICA & MENA",
    tagColor: "#9a3412",
    region: "CAIRO · CAPE TOWN · IRAQ",
    assetFile: "06_africa_mena_1795699982720.jpg",
    objectPos: "center 48%",
    headline: "Cairo Tanker Fire Kills 31; Court Clears Ramaphosa",
    summary:
      "Overturned fuel tanker blaze kills 31 in Cairo; Cape High Court sets aside Phala Phala report as Vaal Dam hits 111%.",
    extra: "MENA & NG: $227M Enugu bust · Iraq border ruling",
  },
  {
    id: "7",
    tag: "7 · LATAM & OCEANIA",
    tagColor: "#047857",
    region: "BRASÍLIA · TASMANIA",
    assetFile: "07_latam_oceania_v2_1795700042870.jpg",
    objectPos: "center 18%",
    headline: "Brazil Recalls Envoy to Argentina; Island Fires",
    summary:
      "Brasília withdraws envoy Julio Bitelli and snubs Milei; bushfires scorch 10% of Flinders Island as AU capex jumps 12.2%.",
    extra: "AMERICAS: Colombia halts BRICS bid · Solomons row",
  },
  {
    id: "8",
    tag: "8 · U.S. & WORLD SPORT",
    tagColor: "#4338ca",
    region: "NYC · GENEVA · DETROIT",
    assetFile: "08_nyc_chess_sport_1795700013596.jpg",
    objectPos: "center 38%",
    headline: "Winds Delay 100th Macy's Parade; Chess Tied 1–1",
    summary:
      "Storm gusts move NYC's centennial parade to Saturday; Gukesh & Sindarov enter FIDE Game 3 tied 1–1 in Geneva.",
    extra: "SPORT: NFL 3-game slate · NBA €10B EU arena plan",
  },
];

function loadDataUri(fileName: string): string {
  const fullPath = join(ASSET_DIR, fileName);
  const raw = readFileSync(fullPath);
  const mime = fileName.endsWith(".png") ? "image/png" : "image/jpeg";
  return `data:${mime};base64,${raw.toString("base64")}`;
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function decodePngRgba(png: Buffer): { width: number; height: number; rgba: Uint8Array } {
  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = 6;
  const idatParts: Buffer[] = [];

  while (offset < png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.subarray(offset + 4, offset + 8).toString("ascii");
    const data = png.subarray(offset + 8, offset + 8 + length);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      colorType = data[9];
    } else if (type === "IDAT") {
      idatParts.push(data);
    } else if (type === "IEND") {
      break;
    }
    offset += 12 + length;
  }

  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const inflated = inflateSync(Buffer.concat(idatParts));
  const rgba = new Uint8Array(width * height * 4);
  const prevRow = new Uint8Array(stride);
  const curRow = new Uint8Array(stride);

  function paeth(a: number, b: number, c: number): number {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    if (pa <= pb && pa <= pc) return a;
    if (pb <= pc) return b;
    return c;
  }

  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    const filter = inflated[rowStart];
    for (let i = 0; i < stride; i++) {
      const raw = inflated[rowStart + 1 + i];
      const left = i >= bpp ? curRow[i - bpp] : 0;
      const up = prevRow[i];
      const upLeft = i >= bpp ? prevRow[i - bpp] : 0;
      let val = raw;
      if (filter === 1) val = (raw + left) & 0xff;
      else if (filter === 2) val = (raw + up) & 0xff;
      else if (filter === 3) val = (raw + ((left + up) >> 1)) & 0xff;
      else if (filter === 4) val = (raw + paeth(left, up, upLeft)) & 0xff;
      curRow[i] = val;
    }
    for (let x = 0; x < width; x++) {
      const dst = (y * width + x) * 4;
      const src = x * bpp;
      rgba[dst] = curRow[src];
      rgba[dst + 1] = curRow[src + 1];
      rgba[dst + 2] = curRow[src + 2];
      rgba[dst + 3] = bpp === 4 ? curRow[src + 3] : 255;
    }
    prevRow.set(curRow);
  }

  return { width, height, rgba };
}

function encodeRgbPng(width: number, height: number, rgba: Uint8Array, quantMask: number): Buffer {
  const bpp = 3;
  const stride = width * bpp;
  const rawData = Buffer.alloc(height * (stride + 1));
  const prev = new Uint8Array(stride);
  const cur = new Uint8Array(stride);

  function paeth(a: number, b: number, c: number): number {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    if (pa <= pb && pa <= pc) return a;
    if (pb <= pc) return b;
    return c;
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const src = (y * width + x) * 4;
      let r = rgba[src];
      let g = rgba[src + 1];
      let b = rgba[src + 2];
      if (quantMask !== 0xff) {
        r = Math.min(255, (r & quantMask) + (r >> 7));
        g = Math.min(255, (g & quantMask) + (g >> 7));
        b = Math.min(255, (b & quantMask) + (b >> 7));
      }
      cur[x * 3] = r;
      cur[x * 3 + 1] = g;
      cur[x * 3 + 2] = b;
    }
    const outRow = y * (stride + 1);
    rawData[outRow] = 4; // Paeth filter
    for (let i = 0; i < stride; i++) {
      const left = i >= bpp ? cur[i - bpp] : 0;
      const up = prev[i];
      const upLeft = i >= bpp ? prev[i - bpp] : 0;
      rawData[outRow + 1 + i] = (cur[i] - paeth(left, up, upLeft)) & 0xff;
    }
    prev.set(cur);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolor RGB (opaque, 25% smaller than RGBA)
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = deflateSync(rawData, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", compressed),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

function encodeIndexedPng(width: number, height: number, rgba: Uint8Array): Buffer {
  // High-contrast 6x7x6 RGB cube (252 colors) + 4 pure greys for razor-sharp typography and rich illustrations
  const palette = Buffer.alloc(256 * 3);
  let idx = 0;
  for (let r = 0; r < 6; r++) {
    for (let g = 0; g < 7; g++) {
      for (let b = 0; b < 6; b++) {
        palette[idx * 3] = Math.round((r * 255) / 5);
        palette[idx * 3 + 1] = Math.round((g * 255) / 6);
        palette[idx * 3 + 2] = Math.round((b * 255) / 5);
        idx++;
      }
    }
  }
  const extraGreys = [15, 42, 110, 246];
  for (const v of extraGreys) {
    palette[idx * 3] = v;
    palette[idx * 3 + 1] = v;
    palette[idx * 3 + 2] = v;
    idx++;
  }

  const bayer4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ];

  const rawRows = Buffer.alloc(height * (width + 1));
  for (let y = 0; y < height; y++) {
    const rowOut = y * (width + 1);
    rawRows[rowOut] = 0; // None filter compresses indexed runs cleanly
    for (let x = 0; x < width; x++) {
      const src = (y * width + x) * 4;
      const d = (bayer4[y & 3][x & 3] - 7.5) * 1.8;
      const r = Math.max(0, Math.min(255, rgba[src] + d));
      const g = Math.max(0, Math.min(255, rgba[src + 1] + d));
      const b = Math.max(0, Math.min(255, rgba[src + 2] + d));
      const ri = Math.round((r * 5) / 255);
      const gi = Math.round((g * 6) / 255);
      const bi = Math.round((b * 5) / 255);
      rawRows[rowOut + 1 + x] = ri * 42 + gi * 6 + bi;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 3; // indexed-color PNG
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = deflateSync(rawRows, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    makeChunk("IHDR", ihdr),
    makeChunk("PLTE", palette),
    makeChunk("IDAT", compressed),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

function buildHtml(): string {
  const heroArt = loadDataUri(HERO_ASSET);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1024px;
    height: 1024px;
    overflow: hidden;
    background: #f5f1e8;
    color: #0f172a;
    font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .page {
    width: 1024px;
    height: 1024px;
    display: flex;
    flex-direction: column;
    padding: 8px 10px 6px 10px;
    gap: 6px;
    border: 3px solid #0b192c;
    background: #f6f2e9;
  }
  .masthead {
    height: 62px;
    background: linear-gradient(90deg, #091526 0%, #102542 70%, #091526 100%);
    color: #ffffff;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 14px;
    border-bottom: 3px solid #dc2626;
  }
  .mast-left .kicker {
    font-size: 9.5px;
    font-weight: 800;
    letter-spacing: 1.3px;
    color: #fbbf24;
    text-transform: uppercase;
  }
  .mast-left h1 {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 28px;
    font-weight: 900;
    letter-spacing: 0.6px;
    line-height: 1.08;
    color: #ffffff;
  }
  .date-badge {
    background: #dc2626;
    border: 1.5px solid #fca5a5;
    padding: 5px 12px;
    text-align: right;
    border-radius: 3px;
  }
  .date-badge .top {
    font-size: 8.5px;
    font-weight: 800;
    letter-spacing: 1px;
    color: #fef08a;
  }
  .date-badge .bot {
    font-size: 14px;
    font-weight: 900;
    letter-spacing: 0.5px;
    color: #ffffff;
  }
  .ticker {
    height: 30px;
    background: #ebe4d5;
    border: 1.5px solid #1e293b;
    display: grid;
    grid-template-columns: repeat(8, 1fr);
  }
  .tick {
    padding: 2px 5px;
    border-right: 1px solid #cbd5e1;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .tick:last-child { border-right: none; }
  .tick .tz { font-size: 7.5px; font-weight: 900; color: #b91c1c; letter-spacing: 0.3px; }
  .tick .ev { font-size: 8px; font-weight: 700; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  .hero-row {
    height: 266px;
    display: grid;
    grid-template-columns: 642px 350px;
    gap: 8px;
  }
  .card {
    background: #ffffff;
    border: 2px solid #0f172a;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .hero-art-wrap {
    position: relative;
    height: 180px;
    width: 100%;
    overflow: hidden;
    border-bottom: 2px solid #0f172a;
    background: #0b192c;
  }
  .hero-art-wrap img, .panel-art img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .pill {
    position: absolute;
    top: 6px;
    left: 6px;
    padding: 3px 8px;
    font-size: 9.5px;
    font-weight: 900;
    letter-spacing: 0.5px;
    color: #ffffff;
    border: 1.5px solid rgba(255,255,255,0.92);
    box-shadow: 0 2px 6px rgba(0,0,0,0.5);
    text-transform: uppercase;
  }
  .region-pill {
    position: absolute;
    bottom: 5px;
    right: 6px;
    padding: 2px 7px;
    font-size: 8.5px;
    font-weight: 800;
    background: rgba(9, 21, 38, 0.92);
    color: #fde68a;
    border: 1px solid rgba(251, 191, 36, 0.75);
    letter-spacing: 0.4px;
  }
  .hero-body {
    padding: 5px 11px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    flex: 1;
  }
  .hero-body h2 {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 18.2px;
    font-weight: 900;
    line-height: 1.12;
    color: #091526;
  }
  .hero-body p {
    font-size: 10.6px;
    line-height: 1.24;
    color: #1e293b;
    font-weight: 600;
  }
  .extra-line {
    margin-top: auto;
    font-size: 8.3px;
    font-weight: 800;
    color: #7c2d12;
    background: #fef3c7;
    border-left: 3px solid #d97706;
    padding: 2px 5px;
    white-space: nowrap;
  }

  .atlas-card {
    background: #0b192c;
    color: #f8fafc;
    border: 2px solid #0f172a;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .atlas-head {
    background: #132a46;
    padding: 4px 9px;
    font-size: 9px;
    font-weight: 900;
    letter-spacing: 0.8px;
    color: #fbbf24;
    border-bottom: 1px solid #334155;
    display: flex;
    justify-content: space-between;
  }
  .atlas-map {
    height: 152px;
    position: relative;
    background: radial-gradient(circle at 50% 45%, #153359 0%, #07111e 100%);
    border-bottom: 1.5px solid #334155;
  }
  .atlas-list {
    padding: 5px 8px;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 2.5px 6px;
    background: #fdfbf7;
    color: #0f172a;
    flex: 1;
    align-content: center;
  }
  .al-item {
    font-size: 9px;
    line-height: 1.2;
    font-weight: 800;
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .dot {
    width: 13px;
    height: 13px;
    border-radius: 50%;
    color: #fff;
    font-size: 8px;
    font-weight: 900;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .mid-row {
    height: 304px;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }
  .bot-row {
    height: 294px;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
  }
  .panel-art {
    position: relative;
    height: 168px;
    width: 100%;
    overflow: hidden;
    border-bottom: 2px solid #0f172a;
    background: #0f172a;
  }
  .bot-row .panel-art {
    height: 152px;
  }
  .panel-body {
    padding: 6px 8px 5px 8px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    flex: 1;
  }
  .panel-body h3 {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 14.6px;
    font-weight: 900;
    line-height: 1.13;
    color: #091526;
  }
  .bot-row .panel-body h3 {
    font-size: 13.5px;
    line-height: 1.13;
  }
  .panel-body p {
    font-size: 10.1px;
    line-height: 1.22;
    color: #1e293b;
    font-weight: 600;
  }
  .bot-row .panel-body p {
    font-size: 9.6px;
    line-height: 1.2;
  }
  .footer {
    height: 22px;
    background: #091526;
    color: #e2e8f0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 10px;
    font-size: 8.8px;
    font-weight: 800;
    letter-spacing: 0.7px;
  }
</style>
</head>
<body>
  <div class="page">
    <div class="masthead">
      <div class="mast-left">
        <div class="kicker">THE WORLD IN ONE DAY · 6 CONTINENTS &amp; ORBIT · GLOBAL EDITORIAL ATLAS</div>
        <h1>THURSDAY, 26 NOVEMBER 2026</h1>
      </div>
      <div class="date-badge">
        <div class="top">VERIFIED SAME-DAY EDITION</div>
        <div class="bot">26 NOV 2026 · UTC</div>
      </div>
    </div>

    <div class="ticker">
      <div class="tick"><span class="tz">KYOTO · ASEAN+3</span><span class="ev">Digital payments link</span></div>
      <div class="tick"><span class="tz">BANGKOK · INDIA</span><span class="ev">Refinery blast &amp; Nov 26</span></div>
      <div class="tick"><span class="tz">ANTALYA · COP31</span><span class="ev">Talks collapse at +50h</span></div>
      <div class="tick"><span class="tz">CAIRO · CAPE TOWN</span><span class="ev">Tanker fire &amp; SA ruling</span></div>
      <div class="tick"><span class="tz">BRUSSELS · UK</span><span class="ev">EU deadlock &amp; £8B subs</span></div>
      <div class="tick"><span class="tz">ORBIT · TIANGONG</span><span class="ev">1M AI sats &amp; astronaut</span></div>
      <div class="tick"><span class="tz">D.C. · BRASÍLIA</span><span class="ev">20–45% Section 301 push</span></div>
      <div class="tick"><span class="tz">NYC · GENEVA</span><span class="ev">Parade storm &amp; FIDE 1–1</span></div>
    </div>

    <div class="hero-row">
      <div class="card">
        <div class="hero-art-wrap">
          <img src="${heroArt}" style="object-position: center 56%" alt="" />
          <div class="pill" style="background:#dc2626">1 · GLOBAL TRADE &amp; INDUSTRY</div>
          <div class="region-pill">WASHINGTON · BEIJING · BRUSSELS · BRASÍLIA</div>
        </div>
        <div class="hero-body">
          <h2>U.S. Proposes 20%–45% Section 301 Tariffs Across 14 Partners; China, EU &amp; Brazil Push Back</h2>
          <p>Washington unveils Section 301 levies targeting excess industrial capacity across 14 economies; Beijing vows countermeasures and Brasília calls the threat unacceptable.</p>
          <div class="extra-line">TRADE PULSE: China warns of retaliation · EU weighs response · Dominican Punta Cana air-cargo hub expands</div>
        </div>
      </div>

      <div class="atlas-card">
        <div class="atlas-head">
          <span>20+ VERIFIED DISPATCHES · GLOBAL MAP</span>
          <span>26 NOV 2026</span>
        </div>
        <div class="atlas-map">
          <svg viewBox="0 0 350 152" width="350" height="152" xmlns="http://www.w3.org/2000/svg">
            <g stroke="#1e3a5f" stroke-width="0.6" opacity="0.65">
              <line x1="0" y1="32" x2="350" y2="32" />
              <line x1="0" y1="68" x2="350" y2="68" />
              <line x1="0" y1="104" x2="350" y2="104" />
              <line x1="0" y1="136" x2="350" y2="136" />
              <line x1="70" y1="0" x2="70" y2="152" />
              <line x1="140" y1="0" x2="140" y2="152" />
              <line x1="210" y1="0" x2="210" y2="152" />
              <line x1="280" y1="0" x2="280" y2="152" />
            </g>
            <!-- Realistic multi-continent silhouettes -->
            <!-- North & Central America + Greenland -->
            <path d="M18,30 L34,23 L58,22 L82,27 L98,38 L92,50 L84,58 L76,68 L69,76 L62,72 L55,64 L44,58 L36,48 L22,42 Z" fill="#254e80" stroke="#7dd3fc" stroke-width="0.8"/>
            <path d="M104,17 L126,15 L122,27 L108,28 Z" fill="#254e80" stroke="#7dd3fc" stroke-width="0.7"/>
            <!-- South America -->
            <path d="M82,80 L102,82 L118,95 L116,112 L104,132 L94,144 L88,136 L86,114 L78,96 Z" fill="#254e80" stroke="#7dd3fc" stroke-width="0.8"/>
            <!-- Europe & UK -->
            <path d="M148,36 L154,32 L156,39 L149,41 Z" fill="#254e80" stroke="#7dd3fc" stroke-width="0.7"/>
            <path d="M156,28 L174,21 L196,23 L206,34 L198,48 L184,52 L170,50 L158,46 Z" fill="#254e80" stroke="#7dd3fc" stroke-width="0.8"/>
            <!-- Africa & Arabia -->
            <path d="M152,56 L178,54 L196,58 L214,62 L218,74 L206,82 L202,102 L192,126 L180,134 L172,120 L168,98 L154,84 L148,68 Z" fill="#254e80" stroke="#7dd3fc" stroke-width="0.8"/>
            <!-- Eurasia, India, SE Asia, Japan -->
            <path d="M204,24 L254,19 L306,24 L318,38 L302,52 L292,66 L276,78 L266,86 L256,74 L244,82 L234,68 L218,60 L204,48 Z" fill="#254e80" stroke="#7dd3fc" stroke-width="0.8"/>
            <path d="M308,46 L315,50 L312,60 L305,56 Z" fill="#254e80" stroke="#7dd3fc" stroke-width="0.7"/>
            <path d="M270,84 L288,88 L294,96 L274,95 Z" fill="#254e80" stroke="#7dd3fc" stroke-width="0.7"/>
            <!-- Australia, Tasmania & NZ -->
            <path d="M278,104 L308,102 L322,114 L316,128 L292,130 L278,120 Z" fill="#254e80" stroke="#7dd3fc" stroke-width="0.8"/>
            <circle cx="310" cy="135" r="2.6" fill="#254e80" stroke="#7dd3fc" stroke-width="0.7"/>
            <path d="M332,128 L338,136 L333,140 Z" fill="#254e80" stroke="#7dd3fc" stroke-width="0.7"/>
            <!-- Orbital Ring -->
            <path d="M24,18 Q175,3 326,18" fill="none" stroke="#2dd4bf" stroke-width="1.3" stroke-dasharray="4 3"/>
            <!-- Secondary location beacons -->
            <g fill="#fbbf24" stroke="#091526" stroke-width="0.8">
              <circle cx="80" cy="86" r="2.8"/><!-- Bogota -->
              <circle cx="96" cy="132" r="2.8"/><!-- Buenos Aires -->
              <circle cx="152" cy="37" r="2.8"/><!-- London -->
              <circle cx="170" cy="43" r="2.8"/><!-- Geneva -->
              <circle cx="206" cy="60" r="2.8"/><!-- Baghdad -->
              <circle cx="172" cy="84" r="2.8"/><!-- Enugu -->
              <circle cx="183" cy="130" r="2.8"/><!-- Cape Town -->
              <circle cx="242" cy="70" r="2.8"/><!-- Delhi -->
              <circle cx="290" cy="48" r="2.8"/><!-- Beijing -->
              <circle cx="310" cy="53" r="2.8"/><!-- Kyoto -->
              <circle cx="310" cy="135" r="3.2"/><!-- Tasmania -->
            </g>
            <!-- Primary numbered badges -->
            <g font-family="Segoe UI, sans-serif" font-size="8.2" font-weight="900" text-anchor="middle" fill="#fff">
              <circle cx="72" cy="50" r="7.2" fill="#dc2626" stroke="#fff" stroke-width="1.2"/><text x="72" y="53">1</text>
              <circle cx="87" cy="44" r="7.2" fill="#4338ca" stroke="#fff" stroke-width="1.2"/><text x="87" y="47">8</text>
              <circle cx="109" cy="106" r="7.2" fill="#047857" stroke="#fff" stroke-width="1.2"/><text x="109" y="109">7</text>
              <circle cx="165" cy="36" r="7.2" fill="#1d4ed8" stroke="#fff" stroke-width="1.2"/><text x="165" y="39">3</text>
              <circle cx="195" cy="49" r="7.2" fill="#b91c1c" stroke="#fff" stroke-width="1.2"/><text x="195" y="52">2</text>
              <circle cx="191" cy="67" r="7.2" fill="#9a3412" stroke="#fff" stroke-width="1.2"/><text x="191" y="70">6</text>
              <circle cx="236" cy="12" r="7.2" fill="#0f766e" stroke="#fff" stroke-width="1.2"/><text x="236" y="15">4</text>
              <circle cx="268" cy="74" r="7.2" fill="#c2410c" stroke="#fff" stroke-width="1.2"/><text x="268" y="77">5</text>
            </g>
          </svg>
        </div>
        <div class="atlas-list">
          <div class="al-item"><span class="dot" style="background:#dc2626">1</span>US 20–45% Tariff Clash</div>
          <div class="al-item"><span class="dot" style="background:#c2410c">5</span>Bangkok Blast &amp; Kyoto</div>
          <div class="al-item"><span class="dot" style="background:#b91c1c">2</span>COP31 Antalya Collapse</div>
          <div class="al-item"><span class="dot" style="background:#9a3412">6</span>Cairo Fire &amp; SA Court</div>
          <div class="al-item"><span class="dot" style="background:#1d4ed8">3</span>EU Budget &amp; £8B UK Subs</div>
          <div class="al-item"><span class="dot" style="background:#047857">7</span>Brazil Envoy &amp; Tasmania</div>
          <div class="al-item"><span class="dot" style="background:#0f766e">4</span>1M AI Sats &amp; Tiangong</div>
          <div class="al-item"><span class="dot" style="background:#4338ca">8</span>NYC Parade &amp; FIDE 1–1</div>
        </div>
      </div>
    </div>

    <div class="mid-row">
      ${MIDDLE_STORIES.map(
        (s) => `
      <div class="card">
        <div class="panel-art">
          <img src="${loadDataUri(s.assetFile)}" style="object-position:${s.objectPos}" alt="" />
          <div class="pill" style="background:${s.tagColor}">${s.tag}</div>
          <div class="region-pill">${s.region}</div>
        </div>
        <div class="panel-body">
          <h3>${s.headline}</h3>
          <p>${s.summary}</p>
          <div class="extra-line">${s.extra}</div>
        </div>
      </div>`
      ).join("")}
    </div>

    <div class="bot-row">
      ${BOTTOM_STORIES.map(
        (s) => `
      <div class="card">
        <div class="panel-art">
          <img src="${loadDataUri(s.assetFile)}" style="object-position:${s.objectPos}" alt="" />
          <div class="pill" style="background:${s.tagColor}">${s.tag}</div>
          <div class="region-pill">${s.region}</div>
        </div>
        <div class="panel-body">
          <h3>${s.headline}</h3>
          <p>${s.summary}</p>
          <div class="extra-line">${s.extra}</div>
        </div>
      </div>`
      ).join("")}
    </div>

    <div class="footer">
      <span>VERIFIED GLOBAL NEWS SUMMARY · THURSDAY, 26 NOVEMBER 2026</span>
      <span>NORTH AMERICA · LATIN AMERICA · EUROPE · MENA · AFRICA · ASIA · OCEANIA · ORBIT</span>
    </div>
  </div>
</body>
</html>`;
}

function findBrowserExecutable(): string {
  const candidates = [
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  ];
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  throw new Error("No Chromium/Edge browser found for headless rendering");
}

function renderAndOptimize(): void {
  const workDir = join(tmpdir(), `news26-render-${Date.now()}`);
  mkdirSync(workDir, { recursive: true });
  const htmlPath = join(workDir, "broadsheet.html");
  const rawPngPath = join(workDir, "raw.png");

  try {
    writeFileSync(htmlPath, buildHtml(), "utf8");
    const browser = findBrowserExecutable();
    const fileUrl = `file:///${htmlPath.replace(/\\/g, "/")}`;
    execFileSync(
      browser,
      [
        "--headless=new",
        "--disable-gpu",
        "--hide-scrollbars",
        "--force-device-scale-factor=1",
        `--window-size=${CANVAS_SIZE},${CANVAS_SIZE}`,
        `--screenshot=${rawPngPath}`,
        fileUrl,
      ],
      { stdio: "ignore", timeout: 45_000 }
    );

    const rawBuf = readFileSync(rawPngPath);
    const { width, height, rgba } = decodePngRgba(rawBuf);
    if (width !== CANVAS_SIZE || height !== CANVAS_SIZE) {
      throw new Error(`Unexpected screenshot size ${width}x${height}`);
    }

    const masks = [0xff, 0xfe, 0xfc, 0xf8, 0xf0];
    let chosen: Buffer | null = null;
    for (const mask of masks) {
      const candidate = encodeRgbPng(width, height, rgba, mask);
      console.log(`rgb mask=0x${mask.toString(16)} -> ${candidate.length} bytes`);
      if (candidate.length <= MAX_BYTES - 24_000) {
        chosen = candidate;
        break;
      }
    }
    if (!chosen) {
      const indexed = encodeIndexedPng(width, height, rgba);
      console.log(`indexed 8-bit PNG -> ${indexed.length} bytes`);
      if (indexed.length <= MAX_BYTES - 8_000) {
        chosen = indexed;
      }
    }
    if (!chosen) {
      throw new Error("Could not fit PNG within 1 MiB budget");
    }
    writeFileSync(OUTPUT_PNG, chosen);
    console.log(`Wrote ${OUTPUT_PNG} (${chosen.length} bytes)`);
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

renderAndOptimize();
