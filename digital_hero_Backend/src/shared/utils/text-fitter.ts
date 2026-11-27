import type { PlaceholderRule } from '../types/common.js';

const PT_TO_MM = 25.4 / 72;

export interface FittedTextResult {
  fontSizePt: number;
  letterSpacingEm: number;
  lines: string[];
  fits: boolean;
  overflowed: boolean;
}

function estimateTextWidthMm(text: string, fontSizePt: number, trackingPt: number): number {
  const fontSizeMm = fontSizePt * PT_TO_MM;
  const trackingMm = trackingPt * PT_TO_MM;
  let total = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const factor =
      ch === ' '
        ? 0.28
        : 'ilIjtfr.,:;!|'.includes(ch)
        ? 0.34
        : 'MWmw@#%&'.includes(ch)
        ? 0.82
        : 0.56;
    total += fontSizeMm * factor + (i > 0 ? trackingMm : 0);
  }
  return total;
}

function wrapLines(
  text: string,
  maxWidthMm: number,
  fontSizePt: number,
  trackingPt: number
): { lines: string[]; maxWidthSeen: number } {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];
  let maxWidthSeen = 0;

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }

    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (estimateTextWidthMm(candidate, fontSizePt, trackingPt) <= maxWidthMm) {
        current = candidate;
      } else {
        maxWidthSeen = Math.max(maxWidthSeen, estimateTextWidthMm(current, fontSizePt, trackingPt));
        lines.push(current);
        current = words[i];
      }
    }
    maxWidthSeen = Math.max(maxWidthSeen, estimateTextWidthMm(current, fontSizePt, trackingPt));
    lines.push(current);
  }

  return { lines, maxWidthSeen };
}

export function fitTextToPlaceholder(
  rawText: string,
  rule: Pick<
    PlaceholderRule,
    | 'width_mm'
    | 'height_mm'
    | 'min_font_size'
    | 'max_font_size'
    | 'shrink_to_fit'
    | 'min_tracking'
    | 'max_tracking'
  >
): FittedTextResult {
  const text = (rawText ?? '').trim();
  if (!text) {
    return {
      fontSizePt: rule.max_font_size,
      letterSpacingEm: 0,
      lines: [''],
      fits: true,
      overflowed: false,
    };
  }

  const lineHeightFactor = 1.18;

  if (!rule.shrink_to_fit) {
    const wrapped = wrapLines(text, rule.width_mm, rule.max_font_size, 0);
    const totalH = wrapped.lines.length * rule.max_font_size * PT_TO_MM * lineHeightFactor;
    const fits = wrapped.maxWidthSeen <= rule.width_mm + 0.1 && totalH <= rule.height_mm + 0.1;
    return {
      fontSizePt: rule.max_font_size,
      letterSpacingEm: 0,
      lines: wrapped.lines,
      fits,
      overflowed: !fits,
    };
  }

  for (let size = rule.max_font_size; size >= rule.min_font_size; size -= 0.5) {
    const trackingSteps = [0, rule.min_tracking * 0.5, rule.min_tracking];
    for (const trackingPt of trackingSteps) {
      const wrapped = wrapLines(text, rule.width_mm, size, trackingPt);
      const totalH = wrapped.lines.length * size * PT_TO_MM * lineHeightFactor;
      if (wrapped.maxWidthSeen <= rule.width_mm + 0.05 && totalH <= rule.height_mm + 0.05) {
        return {
          fontSizePt: Number(size.toFixed(1)),
          letterSpacingEm: Number((trackingPt / Math.max(size, 1)).toFixed(4)),
          lines: wrapped.lines,
          fits: true,
          overflowed: false,
        };
      }
    }
  }

  const fallback = wrapLines(text, rule.width_mm, rule.min_font_size, rule.min_tracking);
  return {
    fontSizePt: rule.min_font_size,
    letterSpacingEm: Number((rule.min_tracking / Math.max(rule.min_font_size, 1)).toFixed(4)),
    lines: fallback.lines,
    fits: false,
    overflowed: true,
  };
}
