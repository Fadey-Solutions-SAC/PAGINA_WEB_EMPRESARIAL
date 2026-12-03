import { jsPDF } from "jspdf";

/** Identificación digital: carnet horizontal tipo CR80 (85.6 × 54 mm). */
const CARD_W_MM = 85.6;
const CARD_H_MM = 54;
const DPI = 400;
const W = Math.round((CARD_W_MM / 25.4) * DPI);
const H = Math.round((CARD_H_MM / 25.4) * DPI);
const FONT = '"Space Grotesk", sans-serif';
const GOLD = "#d4af37";
const GOLD_SOFT = "#f3d98a";

export type DigitalIdInput = {
  code: string;
  fullName: string;
  position: string;
  dni: string;
  area: string;
  photoUrl: string;
  qrSvg: string;
};

function loadImage(src: string, cors = false) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    if (cors) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`No se pudo cargar ${src}`));
    img.src = src;
  });
}

async function svgToImage(svg: string) {
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  try {
    return await loadImage(url);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function goldGradient(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, "#8a6512");
  g.addColorStop(0.35, GOLD_SOFT);
  g.addColorStop(0.55, GOLD);
  g.addColorStop(1, "#7a5810");
  return g;
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, size: number, weight: string) {
  let s = size;
  ctx.font = `${weight} ${s}px ${FONT}`;
  while (s > 10 && ctx.measureText(text).width > maxWidth) {
    s -= 1;
    ctx.font = `${weight} ${s}px ${FONT}`;
  }
  return s;
}

function spacedText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number) {
  let cx = x;
  for (const ch of text) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + spacing;
  }
}

/** Divide el nombre en máximo 2 líneas equilibradas. */
function splitName(ctx: CanvasRenderingContext2D, name: string, maxWidth: number) {
  if (ctx.measureText(name).width <= maxWidth) return [name];
  const words = name.split(/\s+/);
  let best = [name];
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(" ");
    const b = words.slice(i).join(" ");
    const diff = Math.abs(ctx.measureText(a).width - ctx.measureText(b).width);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = [a, b];
    }
  }
  return best;
}

export async function renderDigitalIdCanvas(input: DigitalIdInput) {
  await document.fonts.ready;
  const [logo, photo, qr] = await Promise.all([
    loadImage("/logo-fadey.png"),
    loadImage(input.photoUrl, true),
    svgToImage(input.qrSvg),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo crear el lienzo");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const R = H * 0.06;

  // Fondo negro con textura diagonal
  ctx.save();
  roundRect(ctx, 0, 0, W, H, R);
  ctx.clip();
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#0d0d10");
  bg.addColorStop(0.5, "#16161a");
  bg.addColorStop(1, "#0a0a0c");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(255,255,255,0.025)";
  ctx.lineWidth = 2;
  for (let x = -H; x < W; x += 18) {
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.lineTo(x + H, 0);
    ctx.stroke();
  }

  // Bandas doradas en esquinas (estilo fotocheck)
  ctx.fillStyle = goldGradient(ctx, 0, 0, W * 0.2, H * 0.3);
  ctx.beginPath();
  ctx.moveTo(0, H * 0.2);
  ctx.lineTo(W * 0.11, 0);
  ctx.lineTo(W * 0.135, 0);
  ctx.lineTo(0, H * 0.25);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = goldGradient(ctx, W * 0.8, H * 0.7, W, H);
  ctx.beginPath();
  ctx.moveTo(W, H * 0.72);
  ctx.lineTo(W * 0.85, H);
  ctx.lineTo(W * 0.875, H);
  ctx.lineTo(W, H * 0.78);
  ctx.closePath();
  ctx.fill();
  const glow = ctx.createRadialGradient(W * 0.08, 0, 0, W * 0.08, 0, W * 0.25);
  glow.addColorStop(0, "rgba(212,175,55,0.18)");
  glow.addColorStop(1, "rgba(212,175,55,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // Borde
  ctx.lineWidth = H * 0.008;
  ctx.strokeStyle = goldGradient(ctx, 0, 0, W, H);
  roundRect(ctx, ctx.lineWidth / 2, ctx.lineWidth / 2, W - ctx.lineWidth, H - ctx.lineWidth, R);
  ctx.stroke();

  // Encabezado
  const pad = W * 0.045;
  const logoH = H * 0.15;
  const logoW = logoH * (logo.naturalWidth / logo.naturalHeight);
  const headY = H * 0.075;
  // "lighten" funde el fondo negro del PNG con el fondo de la tarjeta
  ctx.save();
  ctx.globalCompositeOperation = "lighten";
  ctx.drawImage(logo, pad + W * 0.04, headY, logoW, logoH);
  ctx.restore();
  const brandX = pad + W * 0.04 + logoW + W * 0.018;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 ${H * 0.07}px ${FONT}`;
  spacedText(ctx, "FADEY SOLUTIONS", brandX, headY + logoH * 0.55, H * 0.006);
  ctx.fillStyle = GOLD;
  ctx.font = `700 ${H * 0.036}px ${FONT}`;
  spacedText(ctx, "IDENTIFICACIÓN DE COLABORADOR", brandX, headY + logoH * 0.95, H * 0.006);

  const lineY = headY + logoH + H * 0.045;
  const line = ctx.createLinearGradient(pad, 0, W - pad, 0);
  line.addColorStop(0, "rgba(212,175,55,0)");
  line.addColorStop(0.15, GOLD);
  line.addColorStop(0.85, GOLD);
  line.addColorStop(1, "rgba(212,175,55,0)");
  ctx.fillStyle = line;
  ctx.fillRect(pad, lineY, W - pad * 2, H * 0.004);

  // Foto
  const photoX = pad + W * 0.01;
  const photoY = lineY + H * 0.05;
  const photoH = H * 0.56;
  const photoW = photoH * 0.8;
  const pr = H * 0.03;
  ctx.save();
  roundRect(ctx, photoX, photoY, photoW, photoH, pr);
  ctx.clip();
  ctx.fillStyle = "#e5e5e5";
  ctx.fillRect(photoX, photoY, photoW, photoH);
  const ir = photo.naturalWidth / photo.naturalHeight;
  const tr = photoW / photoH;
  let sw = photo.naturalWidth;
  let sh = photo.naturalHeight;
  let sx = 0;
  let sy = 0;
  if (ir > tr) {
    sw = sh * tr;
    sx = (photo.naturalWidth - sw) / 2;
  } else {
    sh = sw / tr;
    sy = (photo.naturalHeight - sh) * 0.25;
  }
  ctx.drawImage(photo, sx, sy, sw, sh, photoX, photoY, photoW, photoH);
  ctx.restore();
  ctx.lineWidth = H * 0.008;
  ctx.strokeStyle = goldGradient(ctx, photoX, photoY, photoX + photoW, photoY + photoH);
  roundRect(ctx, photoX, photoY, photoW, photoH, pr);
  ctx.stroke();

  // QR
  const qrSize = H * 0.4;
  const qrX = W - pad - qrSize - W * 0.005;
  const qrY = photoY + H * 0.01;
  ctx.fillStyle = "#ffffff";
  roundRect(ctx, qrX, qrY, qrSize, qrSize, H * 0.02);
  ctx.fill();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qr, qrX + qrSize * 0.03, qrY + qrSize * 0.03, qrSize * 0.94, qrSize * 0.94);
  ctx.imageSmoothingEnabled = true;
  ctx.lineWidth = H * 0.005;
  ctx.strokeStyle = GOLD;
  roundRect(ctx, qrX, qrY, qrSize, qrSize, H * 0.02);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.textAlign = "center";
  ctx.font = `700 ${H * 0.03}px ${FONT}`;
  ctx.fillText("ESCANEA PARA VERIFICAR", qrX + qrSize / 2, qrY + qrSize + H * 0.05);

  // Datos
  const dataX = photoX + photoW + W * 0.035;
  const dataW = qrX - dataX - W * 0.025;
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  const nameSize = fitText(ctx, input.fullName, dataW * 1.9, H * 0.064, "700");
  ctx.font = `700 ${nameSize}px ${FONT}`;
  const nameLines = splitName(ctx, input.fullName, dataW);
  const lineSize = Math.min(nameSize, ...nameLines.map((l) => fitText(ctx, l, dataW, nameSize, "700")));
  ctx.font = `700 ${lineSize}px ${FONT}`;
  let y = photoY + lineSize * 0.95;
  for (const l of nameLines) {
    ctx.fillText(l, dataX, y);
    y += lineSize * 1.12;
  }

  ctx.fillStyle = GOLD;
  const roleSize = fitText(ctx, input.position.toUpperCase(), dataW, H * 0.04, "700");
  ctx.font = `700 ${roleSize}px ${FONT}`;
  spacedText(ctx, input.position.toUpperCase(), dataX, y + H * 0.005, H * 0.004);

  const facts: [string, string][] = [
    ["DNI", input.dni || "—"],
    ["ÁREA", input.area || "—"],
    ["CÓDIGO", input.code],
  ];
  const rowH = H * 0.058;
  let fy = Math.max(y + H * 0.075, photoY + photoH - rowH * facts.length + rowH * 0.7);
  const labelW = dataW * 0.38;
  for (const [label, value] of facts) {
    ctx.fillStyle = GOLD;
    ctx.font = `700 ${H * 0.032}px ${FONT}`;
    ctx.fillText(label, dataX, fy);
    ctx.fillStyle = "#f4f1e8";
    const vs = fitText(ctx, value, dataW - labelW, H * 0.036, "600");
    ctx.font = `600 ${vs}px ${FONT}`;
    ctx.fillText(value, dataX + labelW, fy);
    ctx.fillStyle = "rgba(212,175,55,0.22)";
    ctx.fillRect(dataX, fy + rowH * 0.3, dataW, H * 0.002);
    fy += rowH;
  }

  // Pie
  const footY = H - H * 0.07;
  ctx.fillStyle = "#cfc7b0";
  ctx.font = `600 ${H * 0.03}px ${FONT}`;
  ctx.textAlign = "left";
  spacedText(ctx, "TECNOLOGÍA • ESTRATEGIA • CONFIANZA", photoX, footY, H * 0.004);
  ctx.textAlign = "right";
  ctx.fillStyle = "#f0ead8";
  ctx.font = `600 ${H * 0.034}px ${FONT}`;
  ctx.fillText("www.fadeysolutions.pe", qrX + qrSize - W * 0.05, footY);

  return canvas;
}

export function downloadDigitalIdPng(canvas: HTMLCanvasElement, code: string) {
  const a = document.createElement("a");
  a.href = canvas.toDataURL("image/png");
  a.download = `${code}-identificacion-digital.png`;
  a.click();
}

export function downloadDigitalIdPdf(canvas: HTMLCanvasElement, code: string) {
  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: [CARD_W_MM, CARD_H_MM],
    compress: true,
  });
  pdf.addImage(canvas.toDataURL("image/jpeg", 0.97), "JPEG", 0, 0, CARD_W_MM, CARD_H_MM);
  pdf.save(`${code}-identificacion-digital.pdf`);
}
