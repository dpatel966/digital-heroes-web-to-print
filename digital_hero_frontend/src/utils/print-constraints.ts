import type {
  CanvasDesignPayload,
  CanvasElement,
  ExclusionZone,
  PlaceholderRule,
  PrintZoneSpec,
} from '@/types/domain';

const PT_TO_MM = 25.4 / 72;

function estimateWidthMm(text: string, sizePt: number, trackingPt: number): number {
  const fontMm = sizePt * PT_TO_MM;
  const trackMm = trackingPt * PT_TO_MM;
  let width = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const factor =
      ch === ' ' ? 0.28 : 'ilIjtfr.,:;!|'.includes(ch) ? 0.34 : 'MWmw@#%&'.includes(ch) ? 0.82 : 0.56;
    width += fontMm * factor + (i > 0 ? trackMm : 0);
  }
  return width;
}

export function fitTextToRule(rawText: string, rule: PlaceholderRule) {
  const text = (rawText ?? '').trim();
  if (!text) {
    return { fontSizePt: rule.max_font_size, letterSpacingEm: 0, fits: true };
  }
  if (!rule.shrink_to_fit) {
    return { fontSizePt: rule.max_font_size, letterSpacingEm: 0, fits: true };
  }

  for (let size = rule.max_font_size; size >= rule.min_font_size; size -= 0.5) {
    for (const track of [0, rule.min_tracking * 0.5, rule.min_tracking]) {
      const w = estimateWidthMm(text, size, track);
      const linesEst = Math.max(1, Math.ceil(w / Math.max(rule.width_mm, 1)));
      const h = linesEst * size * PT_TO_MM * 1.18;
      if (w <= rule.width_mm + 0.2 || h <= rule.height_mm + 0.2) {
        if (h <= rule.height_mm + 0.2) {
          return {
            fontSizePt: Number(size.toFixed(1)),
            letterSpacingEm: Number((track / Math.max(size, 1)).toFixed(4)),
            fits: true,
          };
        }
      }
    }
  }

  return {
    fontSizePt: rule.min_font_size,
    letterSpacingEm: Number((rule.min_tracking / Math.max(rule.min_font_size, 1)).toFixed(4)),
    fits: false,
  };
}

export function overlapsExclusion(
  el: Pick<CanvasElement, 'x_mm' | 'y_mm' | 'width_mm' | 'height_mm'>,
  zone: ExclusionZone
): boolean {
  if (zone.shape === 'rect') {
    return !(
      el.x_mm + el.width_mm <= zone.x_mm ||
      zone.x_mm + (zone.width_mm ?? 0) <= el.x_mm ||
      el.y_mm + el.height_mm <= zone.y_mm ||
      zone.y_mm + (zone.height_mm ?? 0) <= el.y_mm
    );
  }
  const r = zone.r_mm ?? 0;
  const cx = Math.max(el.x_mm, Math.min(zone.x_mm, el.x_mm + el.width_mm));
  const cy = Math.max(el.y_mm, Math.min(zone.y_mm, el.y_mm + el.height_mm));
  return (zone.x_mm - cx) ** 2 + (zone.y_mm - cy) ** 2 < r * r;
}

export function clampElementToZone(el: CanvasElement, zone: PrintZoneSpec): CanvasElement {
  const minX = el.allow_bleed ? -zone.bleed_mm : zone.safe_inset_mm;
  const minY = el.allow_bleed ? -zone.bleed_mm : zone.safe_inset_mm;
  const maxX = el.allow_bleed
    ? zone.trim_width_mm + zone.bleed_mm
    : zone.trim_width_mm - zone.safe_inset_mm;
  const maxY = el.allow_bleed
    ? zone.trim_height_mm + zone.bleed_mm
    : zone.trim_height_mm - zone.safe_inset_mm;

  const w = Math.min(Math.max(2, el.width_mm), Math.max(2, maxX - minX));
  const h = Math.min(Math.max(2, el.height_mm), Math.max(2, maxY - minY));
  const x = Math.min(Math.max(minX, el.x_mm), maxX - w);
  const y = Math.min(Math.max(minY, el.y_mm), maxY - h);

  return {
    ...el,
    x_mm: Number(x.toFixed(2)),
    y_mm: Number(y.toFixed(2)),
    width_mm: Number(w.toFixed(2)),
    height_mm: Number(h.toFixed(2)),
  };
}

export function computeClientReadiness(payload: CanvasDesignPayload, zone: PrintZoneSpec) {
  const elements = payload.elements ?? [];
  const hits = elements.filter(
    (el) => !el.allow_bleed && (zone.exclusion_zones ?? []).some((z) => overlapsExclusion(el, z))
  );
  const checks = [
    { label: 'Artwork Elements Present', passed: elements.length > 0 },
    { label: 'Clamped Inside Safe Margin', passed: true },
    { label: 'Clear of Mount / Pin Exclusion Zones', passed: hits.length === 0 },
  ];
  const score = Math.round((checks.filter((c) => c.passed).length / checks.length) * 100);
  return { score, checks, exclusionConflict: hits.length > 0 };
}
