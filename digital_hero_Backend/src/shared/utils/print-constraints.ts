import type {
  CanvasDesignPayload,
  CanvasElement,
  ExclusionZone,
  PrintZoneSpec,
} from '../types/common.js';

export function rectsIntersect(
  a: { x_mm: number; y_mm: number; width_mm: number; height_mm: number },
  b: { x_mm: number; y_mm: number; width_mm: number; height_mm: number }
): boolean {
  return !(
    a.x_mm + a.width_mm <= b.x_mm ||
    b.x_mm + b.width_mm <= a.x_mm ||
    a.y_mm + a.height_mm <= b.y_mm ||
    b.y_mm + b.height_mm <= a.y_mm
  );
}

export function overlapsExclusionZone(
  el: Pick<CanvasElement, 'x_mm' | 'y_mm' | 'width_mm' | 'height_mm'>,
  zone: ExclusionZone
): boolean {
  if (zone.shape === 'rect') {
    return rectsIntersect(el, {
      x_mm: zone.x_mm,
      y_mm: zone.y_mm,
      width_mm: zone.width_mm ?? 0,
      height_mm: zone.height_mm ?? 0,
    });
  }
  const r = zone.r_mm ?? 0;
  const closestX = Math.max(el.x_mm, Math.min(zone.x_mm, el.x_mm + el.width_mm));
  const closestY = Math.max(el.y_mm, Math.min(zone.y_mm, el.y_mm + el.height_mm));
  const dx = zone.x_mm - closestX;
  const dy = zone.y_mm - closestY;
  return dx * dx + dy * dy < r * r;
}

export function clampElementToPrintZone(el: CanvasElement, zone: PrintZoneSpec): CanvasElement {
  const minX = el.allow_bleed ? -zone.bleed_mm : zone.safe_inset_mm;
  const minY = el.allow_bleed ? -zone.bleed_mm : zone.safe_inset_mm;
  const maxX = el.allow_bleed
    ? zone.trim_width_mm + zone.bleed_mm
    : zone.trim_width_mm - zone.safe_inset_mm;
  const maxY = el.allow_bleed
    ? zone.trim_height_mm + zone.bleed_mm
    : zone.trim_height_mm - zone.safe_inset_mm;

  const maxW = Math.max(2, maxX - minX);
  const maxH = Math.max(2, maxY - minY);

  const width = Math.min(Math.max(2, el.width_mm), maxW);
  const height = Math.min(Math.max(2, el.height_mm), maxH);
  const x = Math.min(Math.max(minX, el.x_mm), maxX - width);
  const y = Math.min(Math.max(minY, el.y_mm), maxY - height);

  return {
    ...el,
    x_mm: Number(x.toFixed(2)),
    y_mm: Number(y.toFixed(2)),
    width_mm: Number(width.toFixed(2)),
    height_mm: Number(height.toFixed(2)),
  };
}

export function evaluateDesignReadiness(
  payload: CanvasDesignPayload | null,
  zone: PrintZoneSpec,
  uploadedMeta?: { file_ext?: string; width_px?: number; height_px?: number; target_dpi?: number }
): { score: number; checks: Array<{ code: string; label: string; passed: boolean; detail: string }> } {
  const checks: Array<{ code: string; label: string; passed: boolean; detail: string }> = [];

  if (!payload && uploadedMeta) {
    const isVector = ['pdf', 'svg', 'ai'].includes(uploadedMeta.file_ext ?? '');
    checks.push({
      code: 'format',
      label: 'Accepted Print Format',
      passed: Boolean(uploadedMeta.file_ext),
      detail: isVector ? `Vector master (.${uploadedMeta.file_ext})` : `Raster upload (.${uploadedMeta.file_ext})`,
    });
    const minDim = Math.min(uploadedMeta.width_px ?? 0, uploadedMeta.height_px ?? 0);
    const resOk = isVector || minDim >= 600;
    checks.push({
      code: 'resolution',
      label: `Print Resolution (${uploadedMeta.target_dpi ?? 300} DPI target)`,
      passed: resOk,
      detail: isVector ? 'Resolution-independent vector' : `${uploadedMeta.width_px}x${uploadedMeta.height_px}px`,
    });
    const score = Math.round((checks.filter((c) => c.passed).length / checks.length) * 100);
    return { score, checks };
  }

  const elements = payload?.elements ?? [];
  checks.push({
    code: 'elements',
    label: 'Printable Artwork Present',
    passed: elements.length > 0,
    detail: `${elements.length} element(s) on canvas`,
  });

  const outOfBounds = elements.filter((el) => {
    const c = clampElementToPrintZone(el, zone);
    return (
      Math.abs(c.x_mm - el.x_mm) > 0.25 ||
      Math.abs(c.y_mm - el.y_mm) > 0.25 ||
      Math.abs(c.width_mm - el.width_mm) > 0.25 ||
      Math.abs(c.height_mm - el.height_mm) > 0.25
    );
  });

  checks.push({
    code: 'safe_zone',
    label: 'Printable Boundary Compliance',
    passed: outOfBounds.length === 0,
    detail: outOfBounds.length === 0 ? 'All elements clamped inside safe zone' : `${outOfBounds.length} out-of-bounds`,
  });

  const exclusionHits = elements.filter(
    (el) => !el.allow_bleed && (zone.exclusion_zones ?? []).some((z) => overlapsExclusionZone(el, z))
  );
  checks.push({
    code: 'exclusion_zones',
    label: 'Mount / Punch Exclusion Zones',
    passed: exclusionHits.length === 0,
    detail: exclusionHits.length === 0 ? 'Clear of mounting slots' : `${exclusionHits.length} overlap(s) detected`,
  });

  const score = Math.round((checks.filter((c) => c.passed).length / checks.length) * 100);
  return { score, checks };
}
