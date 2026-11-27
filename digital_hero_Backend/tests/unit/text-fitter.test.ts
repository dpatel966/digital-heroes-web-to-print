import { describe, expect, it } from 'vitest';
import { clampElementToPrintZone, evaluateDesignReadiness } from '../../src/shared/utils/print-constraints.js';
import { fitTextToPlaceholder } from '../../src/shared/utils/text-fitter.js';

describe('Placeholder Text Fitter & Print-Area Constraints', () => {
  const rule = {
    width_mm: 100,
    height_mm: 24,
    min_font_size: 10,
    max_font_size: 42,
    shrink_to_fit: true,
    min_tracking: -1.5,
    max_tracking: 2,
  };

  it('shrinks font size smoothly to keep long names inside print bounds', () => {
    const shortRes = fitTextToPlaceholder('AARAV', rule);
    const longRes = fitTextToPlaceholder('VENKATESWARA SUBRAMANIAN CHANDRASEKARAN', rule);
    expect(shortRes.fits).toBe(true);
    expect(longRes.fontSizePt).toBeLessThan(shortRes.fontSizePt);
    expect(longRes.fontSizePt).toBeGreaterThanOrEqual(rule.min_font_size);
  });

  it('clamps out-of-bounds artwork strictly inside safe inset', () => {
    const zone = {
      bleed_mm: 3,
      trim_width_mm: 200,
      trim_height_mm: 185,
      safe_inset_mm: 6,
      exclusion_zones: [{ id: 'zip_tl', shape: 'rect' as const, x_mm: 24, y_mm: 10, width_mm: 14, height_mm: 8 }],
    };

    const clamped = clampElementToPrintZone(
      { id: 't1', type: 'text', x_mm: -20, y_mm: -5, width_mm: 40, height_mm: 20 },
      zone
    );
    expect(clamped.x_mm).toBe(6);
    expect(clamped.y_mm).toBe(6);

    const readiness = evaluateDesignReadiness(
      {
        width_mm: 200,
        height_mm: 185,
        bleed_mm: 3,
        safe_margin_mm: 6,
        background_color: '#FFFFFF',
        elements: [
          { id: 'overlap', type: 'text', x_mm: 20, y_mm: 8, width_mm: 25, height_mm: 14 },
        ],
      },
      zone
    );
    expect(readiness.checks.find((c) => c.code === 'exclusion_zones')?.passed).toBe(false);
  });
});
