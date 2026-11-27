import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateCsvRows } from '../../src/modules/csv-merge/csv-merge.service.js';
import {
  buildVectorSvg,
  formatProductionDirectory,
  renderPdfWithPdfLib,
} from '../../src/modules/print-engine/print-engine.service.js';

describe('CSV Validation & PDF-Lib Server Print Engine', () => {
  it('formats OrderID_ProductType_Date_Output directory strictly', () => {
    const out = formatProductionDirectory(
      'DH-2026-00019',
      'race-event-numbers',
      new Date('2026-11-26T00:00:00Z')
    );
    expect(out).toBe('DH-2026-00019_race-event-numbers_20261126_Output');
  });

  it('validates fixture CSV columns and detects missing headers', () => {
    const csvPath = path.resolve(process.cwd(), 'tests/fixtures/sample-race-bibs.csv');
    const buf = fs.readFileSync(csvPath);
    const valid = validateCsvRows(buf, ['bib_number', 'participant_name']);
    expect(valid.rowCount).toBe(3);
    expect(valid.missingColumns).toEqual([]);

    const missing = validateCsvRows(buf, ['bib_number', 'missing_col']);
    expect(missing.missingColumns).toEqual(['missing_col']);
  });

  it('generates real PDF buffer with PDF-Lib and laser cut stroke SVG', async () => {
    const design = {
      width_mm: 150,
      height_mm: 100,
      bleed_mm: 3,
      safe_margin_mm: 5,
      background_color: '#FFFFFF',
      elements: [
        { id: 't1', type: 'text' as const, x_mm: 20, y_mm: 35, width_mm: 110, height_mm: 30, text: 'TEST BIB 402' },
      ],
    };

    const flags = {
      slug: 'laser-cut-work',
      supports_laser_layers: true,
      supports_monochrome_stamp: false,
    };

    const svg = buildVectorSvg(design, { mode: 'production', dpi: 300, divisionFlags: flags });
    expect(svg).toContain('stroke="#FF0000"');

    const pdfBuf = await renderPdfWithPdfLib(design, { mode: 'production', dpi: 300, divisionFlags: flags });
    expect(pdfBuf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(pdfBuf.length).toBeGreaterThan(500);
  });
});
