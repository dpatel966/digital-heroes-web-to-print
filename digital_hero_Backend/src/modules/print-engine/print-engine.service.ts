import { Resvg } from '@resvg/resvg-js';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import sharp from 'sharp';
import { STORAGE_BUCKETS, downloadPrivateBuffer, uploadPrivateBuffer } from '../../config/storage.js';
import type {
  CanvasDesignPayload,
  CanvasElement,
  PlaceholderRule,
  PrintZoneSpec,
} from '../../shared/types/common.js';
import { fitTextToPlaceholder } from '../../shared/utils/text-fitter.js';

const MM_TO_PT = 72 / 25.4;

export interface DivisionFlags {
  slug: string;
  supports_laser_layers: boolean;
  supports_monochrome_stamp: boolean;
}

export interface RenderContext {
  mode: 'proof' | 'production';
  versionLabel?: string;
  dpi: number;
  divisionFlags: DivisionFlags;
  printZones?: PrintZoneSpec;
  placeholders?: PlaceholderRule[];
  rowValues?: Record<string, string>;
  uploadedArtwork?: { buffer: Buffer; mimeType: string } | null;
  embeddedImages?: Map<string, { buffer: Buffer; mimeType: string }>;
}

export function formatProductionDirectory(
  orderNumber: string,
  divisionSlug: string,
  date = new Date()
): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const safeOrder = orderNumber.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeDiv = divisionSlug.replace(/[^a-zA-Z0-9_-]/g, '');
  return `${safeOrder}_${safeDiv}_${y}${m}${d}_Output`;
}

function hexToPdfRgb(hex = '#111318') {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return rgb(0.07, 0.07, 0.09);
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return rgb(Number.isFinite(r) ? r : 0, Number.isFinite(g) ? g : 0, Number.isFinite(b) ? b : 0);
}

function resolveHex(hex: string | undefined, flags: DivisionFlags): string {
  if (!hex) return '#111318';
  if (flags.supports_monochrome_stamp) {
    return hex.toLowerCase() === '#ffffff' ? '#FFFFFF' : '#000000';
  }
  return hex;
}

function escapeXml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function applySubstitutions(
  design: CanvasDesignPayload,
  placeholders: PlaceholderRule[] = [],
  rowValues?: Record<string, string>
): CanvasDesignPayload {
  const merged = { ...(design.placeholder_values ?? {}), ...(rowValues ?? {}) };
  const elements: CanvasElement[] = design.elements.map((el) => {
    if (el.type === 'text' && el.placeholderKey && merged[el.placeholderKey] !== undefined) {
      return { ...el, text: merged[el.placeholderKey] };
    }
    return el;
  });

  for (const rule of placeholders) {
    const val = merged[rule.placeholder_key];
    if (val !== undefined && !elements.some((el) => el.placeholderKey === rule.placeholder_key)) {
      elements.push({
        id: rule.id ?? rule.placeholder_key,
        type: 'text',
        placeholderKey: rule.placeholder_key,
        x_mm: rule.x_mm,
        y_mm: rule.y_mm,
        width_mm: rule.width_mm,
        height_mm: rule.height_mm,
        text: val,
        font_family: rule.font_family,
        font_size_pt: rule.max_font_size,
        color: rule.color_hex,
        align: rule.text_align,
      });
    }
  }

  return { ...design, placeholder_values: merged, elements };
}

export function buildVectorSvg(designInput: CanvasDesignPayload, ctx: RenderContext): string {
  const design = applySubstitutions(designInput, ctx.placeholders, ctx.rowValues);
  const bleed = design.bleed_mm ?? 0;
  const trimW = design.width_mm;
  const trimH = design.height_mm;
  const proofMargin = ctx.mode === 'proof' ? 8 : 0;
  const totalW = trimW + bleed * 2 + proofMargin * 2;
  const totalH = trimH + bleed * 2 + proofMargin * 2;
  const ox = bleed + proofMargin;
  const oy = bleed + proofMargin;

  const placeholderMap = new Map((ctx.placeholders ?? []).map((p) => [p.placeholder_key, p]));
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}mm" height="${totalH}mm" viewBox="0 0 ${totalW} ${totalH}">`,
  ];

  if (ctx.mode === 'proof') {
    parts.push(`<rect x="0" y="0" width="${totalW}" height="${totalH}" fill="#EFECE4"/>`);
  }

  const bg = ctx.divisionFlags.supports_monochrome_stamp
    ? '#FFFFFF'
    : design.background_color || '#FFFFFF';
  parts.push(
    `<rect x="${ox - bleed}" y="${oy - bleed}" width="${trimW + bleed * 2}" height="${
      trimH + bleed * 2
    }" fill="${escapeXml(bg)}"/>`
  );

  if (
    ctx.uploadedArtwork &&
    (ctx.uploadedArtwork.mimeType === 'image/png' || ctx.uploadedArtwork.mimeType === 'image/jpeg')
  ) {
    const b64 = ctx.uploadedArtwork.buffer.toString('base64');
    parts.push(
      `<image href="data:${ctx.uploadedArtwork.mimeType};base64,${b64}" x="${ox - bleed}" y="${
        oy - bleed
      }" width="${trimW + bleed * 2}" height="${trimH + bleed * 2}" preserveAspectRatio="xMidYMid meet"/>`
    );
  }

  for (const el of design.elements) {
    const ex = ox + el.x_mm;
    const ey = oy + el.y_mm;
    const rot = el.rotation_deg
      ? ` transform="rotate(${el.rotation_deg} ${ex + el.width_mm / 2} ${ey + el.height_mm / 2})"`
      : '';

    if (el.type === 'rect') {
      parts.push(
        `<rect x="${ex}" y="${ey}" width="${el.width_mm}" height="${el.height_mm}" fill="${escapeXml(
          el.fill ? resolveHex(el.fill, ctx.divisionFlags) : 'none'
        )}" stroke="${escapeXml(
          el.stroke ? resolveHex(el.stroke, ctx.divisionFlags) : 'none'
        )}" stroke-width="${el.stroke_width_mm ?? 0.3}"${rot}/>`
      );
    } else if (el.type === 'circle') {
      const r = Math.min(el.width_mm, el.height_mm) / 2;
      parts.push(
        `<circle cx="${ex + el.width_mm / 2}" cy="${ey + el.height_mm / 2}" r="${r}" fill="${escapeXml(
          el.fill ? resolveHex(el.fill, ctx.divisionFlags) : 'none'
        )}"${rot}/>`
      );
    } else if (el.type === 'image') {
      const asset = el.storage_path ? ctx.embeddedImages?.get(el.storage_path) : undefined;
      if (asset) {
        parts.push(
          `<image href="data:${escapeXml(asset.mimeType)};base64,${asset.buffer.toString(
            'base64'
          )}" x="${ex}" y="${ey}" width="${el.width_mm}" height="${
            el.height_mm
          }" preserveAspectRatio="xMidYMid meet"${rot}/>`
        );
      }
    } else if (el.type === 'text') {
      const rule = el.placeholderKey ? placeholderMap.get(el.placeholderKey) : undefined;
      const fitted = fitTextToPlaceholder(el.text ?? '', {
        width_mm: rule?.width_mm ?? el.width_mm,
        height_mm: rule?.height_mm ?? el.height_mm,
        min_font_size: rule?.min_font_size ?? 6,
        max_font_size: rule?.max_font_size ?? el.font_size_pt ?? 18,
        shrink_to_fit: rule?.shrink_to_fit ?? true,
        min_tracking: rule?.min_tracking ?? -1.2,
        max_tracking: rule?.max_tracking ?? 2,
      });

      const fontSizeMm = fitted.fontSizePt * (25.4 / 72);
      const lineH = fontSizeMm * 1.18;
      const align = rule?.text_align ?? el.align ?? 'center';
      const anchor = align === 'left' ? 'start' : align === 'right' ? 'end' : 'middle';
      const tx = align === 'left' ? ex : align === 'right' ? ex + el.width_mm : ex + el.width_mm / 2;
      const startY = ey + Math.max(fontSizeMm, (el.height_mm - fitted.lines.length * lineH) / 2 + fontSizeMm * 0.85);
      const color = resolveHex(el.color ?? rule?.color_hex, ctx.divisionFlags);

      parts.push(`<g${rot}>`);
      fitted.lines.forEach((line, idx) => {
        parts.push(
          `<text x="${tx}" y="${startY + idx * lineH}" font-family="sans-serif" font-weight="${
            fitted.fontSizePt >= 22 ? '700' : '500'
          }" font-size="${fontSizeMm.toFixed(2)}" text-anchor="${anchor}" fill="${escapeXml(
            color
          )}">${escapeXml(line)}</text>`
        );
      });
      parts.push(`</g>`);
    }
  }

  if (ctx.divisionFlags.supports_laser_layers) {
    parts.push(
      `<rect x="${ox}" y="${oy}" width="${trimW}" height="${trimH}" fill="none" stroke="#FF0000" stroke-width="0.1"/>`
    );
  }

  if (ctx.mode === 'proof') {
    const safe = design.safe_margin_mm ?? ctx.printZones?.safe_inset_mm ?? 3;
    parts.push(
      `<rect x="${ox}" y="${oy}" width="${trimW}" height="${trimH}" fill="none" stroke="#111318" stroke-width="0.35"/>`
    );
    parts.push(
      `<rect x="${ox + safe}" y="${oy + safe}" width="${Math.max(
        1,
        trimW - safe * 2
      )}" height="${Math.max(
        1,
        trimH - safe * 2
      )}" fill="none" stroke="#2D6A4F" stroke-width="0.25" stroke-dasharray="1.5 1.2"/>`
    );
    parts.push(
      `<text x="${totalW / 2}" y="${totalH - 2.2}" font-family="monospace" font-size="3" text-anchor="middle" fill="#4A4E57">DIGITAL HEROES PROOF ${escapeXml(
        ctx.versionLabel ?? 'v1'
      )} · ${trimW}x${trimH}mm · BLEED ${bleed}mm</text>`
    );
  }

  parts.push('</svg>');
  return parts.join('');
}

export async function renderHighResPngWithSharp(
  svg: string,
  totalWidthMm: number,
  dpi: number
): Promise<Buffer> {
  const pxWidth = Math.max(300, Math.round((totalWidthMm / 25.4) * dpi));
  const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: pxWidth } });
  const rawPng = resvg.render().asPng();
  return sharp(rawPng).withMetadata({ density: dpi }).png().toBuffer();
}

export async function renderPdfWithPdfLib(
  designInput: CanvasDesignPayload,
  ctx: RenderContext
): Promise<Buffer> {
  const design = applySubstitutions(designInput, ctx.placeholders, ctx.rowValues);
  const bleed = design.bleed_mm ?? 0;
  const trimW = design.width_mm;
  const trimH = design.height_mm;
  const proofMargin = ctx.mode === 'proof' ? 8 : 0;
  const totalW = trimW + bleed * 2 + proofMargin * 2;
  const totalH = trimH + bleed * 2 + proofMargin * 2;
  const ox = bleed + proofMargin;
  const oy = bleed + proofMargin;

  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const page = pdfDoc.addPage([totalW * MM_TO_PT, totalH * MM_TO_PT]);

  if (ctx.mode === 'proof') {
    page.drawRectangle({
      x: 0,
      y: 0,
      width: totalW * MM_TO_PT,
      height: totalH * MM_TO_PT,
      color: hexToPdfRgb('#EFECE4'),
    });
  }

  const bgColor = ctx.divisionFlags.supports_monochrome_stamp
    ? '#FFFFFF'
    : design.background_color || '#FFFFFF';
  page.drawRectangle({
    x: (ox - bleed) * MM_TO_PT,
    y: (totalH - (oy + trimH + bleed)) * MM_TO_PT,
    width: (trimW + bleed * 2) * MM_TO_PT,
    height: (trimH + bleed * 2) * MM_TO_PT,
    color: hexToPdfRgb(bgColor),
  });

  // Embed finished customer uploaded PDF or raster
  if (ctx.uploadedArtwork) {
    if (ctx.uploadedArtwork.mimeType === 'application/pdf') {
      try {
        const srcPdf = await PDFDocument.load(ctx.uploadedArtwork.buffer, { ignoreEncryption: true });
        const [embeddedPage] = await pdfDoc.embedPages([srcPdf.getPages()[0]]);
        page.drawPage(embeddedPage, {
          x: (ox - bleed) * MM_TO_PT,
          y: (totalH - (oy + trimH + bleed)) * MM_TO_PT,
          width: (trimW + bleed * 2) * MM_TO_PT,
          height: (trimH + bleed * 2) * MM_TO_PT,
        });
      } catch {
        // Fallback preserved when encrypted or malformed
      }
    } else if (
      ctx.uploadedArtwork.mimeType === 'image/png' ||
      ctx.uploadedArtwork.mimeType === 'image/jpeg'
    ) {
      const img =
        ctx.uploadedArtwork.mimeType === 'image/png'
          ? await pdfDoc.embedPng(ctx.uploadedArtwork.buffer)
          : await pdfDoc.embedJpg(ctx.uploadedArtwork.buffer);
      page.drawImage(img, {
        x: (ox - bleed) * MM_TO_PT,
        y: (totalH - (oy + trimH + bleed)) * MM_TO_PT,
        width: (trimW + bleed * 2) * MM_TO_PT,
        height: (trimH + bleed * 2) * MM_TO_PT,
      });
    }
  }

  const placeholderMap = new Map((ctx.placeholders ?? []).map((p) => [p.placeholder_key, p]));

  for (const el of design.elements) {
    const xPt = (ox + el.x_mm) * MM_TO_PT;
    const yBottomPt = (totalH - (oy + el.y_mm + el.height_mm)) * MM_TO_PT;
    const wPt = el.width_mm * MM_TO_PT;
    const hPt = el.height_mm * MM_TO_PT;
    const rotateOpt = el.rotation_deg ? degrees(-el.rotation_deg) : undefined;

    if (el.type === 'rect') {
      page.drawRectangle({
        x: xPt,
        y: yBottomPt,
        width: wPt,
        height: hPt,
        color: el.fill && el.fill !== 'none' ? hexToPdfRgb(resolveHex(el.fill, ctx.divisionFlags)) : undefined,
        borderColor:
          el.stroke && el.stroke !== 'none'
            ? hexToPdfRgb(resolveHex(el.stroke, ctx.divisionFlags))
            : undefined,
        borderWidth: el.stroke ? (el.stroke_width_mm ?? 0.3) * MM_TO_PT : 0,
        rotate: rotateOpt,
      });
    } else if (el.type === 'circle') {
      page.drawCircle({
        x: xPt + wPt / 2,
        y: yBottomPt + hPt / 2,
        size: Math.min(wPt, hPt) / 2,
        color: el.fill && el.fill !== 'none' ? hexToPdfRgb(resolveHex(el.fill, ctx.divisionFlags)) : undefined,
      });
    } else if (el.type === 'image') {
      const asset = el.storage_path ? ctx.embeddedImages?.get(el.storage_path) : undefined;
      if (asset && (asset.mimeType === 'image/png' || asset.mimeType === 'image/jpeg')) {
        const img =
          asset.mimeType === 'image/png'
            ? await pdfDoc.embedPng(asset.buffer)
            : await pdfDoc.embedJpg(asset.buffer);
        page.drawImage(img, { x: xPt, y: yBottomPt, width: wPt, height: hPt, rotate: rotateOpt });
      }
    } else if (el.type === 'text') {
      const rule = el.placeholderKey ? placeholderMap.get(el.placeholderKey) : undefined;
      const fitted = fitTextToPlaceholder(el.text ?? '', {
        width_mm: rule?.width_mm ?? el.width_mm,
        height_mm: rule?.height_mm ?? el.height_mm,
        min_font_size: rule?.min_font_size ?? 6,
        max_font_size: rule?.max_font_size ?? el.font_size_pt ?? 18,
        shrink_to_fit: rule?.shrink_to_fit ?? true,
        min_tracking: rule?.min_tracking ?? -1.2,
        max_tracking: rule?.max_tracking ?? 2,
      });

      const font = fitted.fontSizePt >= 22 ? fontBold : fontRegular;
      const align = rule?.text_align ?? el.align ?? 'center';
      const lineHeightPt = fitted.fontSizePt * 1.18;
      const totalTextH = fitted.lines.length * lineHeightPt;
      const topOffsetPt = Math.max(0, (hPt - totalTextH) / 2);
      const color = hexToPdfRgb(resolveHex(el.color ?? rule?.color_hex, ctx.divisionFlags));

      fitted.lines.forEach((line, idx) => {
        const textWidthPt = font.widthOfTextAtSize(line, fitted.fontSizePt);
        const lineX =
          align === 'left'
            ? xPt
            : align === 'right'
            ? xPt + wPt - textWidthPt
            : xPt + (wPt - textWidthPt) / 2;
        const lineY =
          (totalH - (oy + el.y_mm)) * MM_TO_PT - topOffsetPt - (idx + 0.85) * lineHeightPt;

        page.drawText(line, {
          x: lineX,
          y: lineY,
          size: fitted.fontSizePt,
          font,
          color,
        });
      });
    }
  }

  // Hairline Laser-Cut Boundary
  if (ctx.divisionFlags.supports_laser_layers) {
    page.drawRectangle({
      x: ox * MM_TO_PT,
      y: (totalH - (oy + trimH)) * MM_TO_PT,
      width: trimW * MM_TO_PT,
      height: trimH * MM_TO_PT,
      borderColor: rgb(1, 0, 0),
      borderWidth: 0.28,
    });
  }

  // Production Trim/Crop Marks
  if (ctx.mode === 'production' && bleed > 0) {
    const mk = Math.min(bleed, 2.5) * MM_TO_PT;
    const xL = ox * MM_TO_PT;
    const xR = (ox + trimW) * MM_TO_PT;
    const yB = (totalH - (oy + trimH)) * MM_TO_PT;
    const yT = (totalH - oy) * MM_TO_PT;
    const b = bleed * MM_TO_PT;
    const c = rgb(0, 0, 0);

    page.drawLine({ start: { x: xL, y: yT + b }, end: { x: xL, y: yT + b - mk }, thickness: 0.5, color: c });
    page.drawLine({ start: { x: xR, y: yT + b }, end: { x: xR, y: yT + b - mk }, thickness: 0.5, color: c });
    page.drawLine({ start: { x: xL, y: yB - b }, end: { x: xL, y: yB - b + mk }, thickness: 0.5, color: c });
    page.drawLine({ start: { x: xR, y: yB - b }, end: { x: xR, y: yB - b + mk }, thickness: 0.5, color: c });
    page.drawLine({ start: { x: xL - b, y: yT }, end: { x: xL - b + mk, y: yT }, thickness: 0.5, color: c });
    page.drawLine({ start: { x: xR + b, y: yT }, end: { x: xR + b - mk, y: yT }, thickness: 0.5, color: c });
    page.drawLine({ start: { x: xL - b, y: yB }, end: { x: xL - b + mk, y: yB }, thickness: 0.5, color: c });
    page.drawLine({ start: { x: xR + b, y: yB }, end: { x: xR + b - mk, y: yB }, thickness: 0.5, color: c });
  }

  if (ctx.mode === 'proof') {
    const safe = design.safe_margin_mm ?? ctx.printZones?.safe_inset_mm ?? 3;
    page.drawRectangle({
      x: ox * MM_TO_PT,
      y: (totalH - (oy + trimH)) * MM_TO_PT,
      width: trimW * MM_TO_PT,
      height: trimH * MM_TO_PT,
      borderColor: hexToPdfRgb('#111318'),
      borderWidth: 0.8,
    });
    page.drawRectangle({
      x: (ox + safe) * MM_TO_PT,
      y: (totalH - (oy + trimH - safe)) * MM_TO_PT,
      width: Math.max(1, trimW - safe * 2) * MM_TO_PT,
      height: Math.max(1, trimH - safe * 2) * MM_TO_PT,
      borderColor: hexToPdfRgb('#2D6A4F'),
      borderWidth: 0.6,
      borderDashArray: [4, 3],
    });
  }

  const bytes = await pdfDoc.save();
  return Buffer.from(bytes);
}

export async function preloadDesignImages(design: CanvasDesignPayload) {
  const map = new Map<string, { buffer: Buffer; mimeType: string }>();
  const paths = Array.from(
    new Set((design.elements ?? []).filter((e) => e.type === 'image' && e.storage_path).map((e) => e.storage_path!))
  );
  await Promise.all(
    paths.map(async (p) => {
      const res = await downloadPrivateBuffer(STORAGE_BUCKETS.CUSTOMER_ARTWORK, p);
      if (res) map.set(p, res);
    })
  );
  return map;
}

export const printEngineService = {
  formatProductionDirectory,

  async generateAndUploadProof(params: {
    userId: string;
    orderNumber: string;
    orderItemId: string;
    versionNumber: number;
    design: CanvasDesignPayload;
    dpi: number;
    divisionFlags: DivisionFlags;
    printZones?: PrintZoneSpec;
    placeholders?: PlaceholderRule[];
    uploadedStoragePath?: string | null;
    sampleRow?: Record<string, string>;
  }): Promise<{ proofPdfPath: string; proofPngPath: string }> {
    const [uploadedArtwork, embeddedImages] = await Promise.all([
      params.uploadedStoragePath
        ? downloadPrivateBuffer(STORAGE_BUCKETS.CUSTOMER_ARTWORK, params.uploadedStoragePath)
        : Promise.resolve(null),
      preloadDesignImages(params.design),
    ]);

    const versionLabel = `v${params.versionNumber}`;
    const ctx: RenderContext = {
      mode: 'proof',
      versionLabel,
      dpi: Math.min(params.dpi, 200),
      divisionFlags: params.divisionFlags,
      printZones: params.printZones,
      placeholders: params.placeholders,
      rowValues: params.sampleRow,
      uploadedArtwork,
      embeddedImages,
    };

    const bleed = params.design.bleed_mm ?? 0;
    const totalW = params.design.width_mm + bleed * 2 + 16;

    const svg = buildVectorSvg(params.design, ctx);
    const [pdfBuf, pngBuf] = await Promise.all([
      renderPdfWithPdfLib(params.design, ctx),
      renderHighResPngWithSharp(svg, totalW, 180),
    ]);

    const base = `${params.userId}/proofs/${params.orderNumber}_${params.orderItemId}_${versionLabel}`;
    const proofPdfPath = `${base}.pdf`;
    const proofPngPath = `${base}.png`;

    await Promise.all([
      uploadPrivateBuffer(STORAGE_BUCKETS.CUSTOMER_ARTWORK, proofPdfPath, pdfBuf, 'application/pdf'),
      uploadPrivateBuffer(STORAGE_BUCKETS.CUSTOMER_ARTWORK, proofPngPath, pngBuf, 'image/png'),
    ]);

    return { proofPdfPath, proofPngPath };
  },
};
