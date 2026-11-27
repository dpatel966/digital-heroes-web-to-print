import { PassThrough } from 'node:stream';
import archiver from 'archiver';
import { parse } from 'csv-parse/sync';
import {
  STORAGE_BUCKETS,
  downloadPrivateBuffer,
  uploadPrivateBuffer,
} from '../../config/storage.js';
import { getSupabaseAdmin } from '../../config/supabase.js';
import type {
  CanvasDesignPayload,
  PlaceholderRule,
  PrintZoneSpec,
} from '../../shared/types/common.js';
import { fitTextToPlaceholder } from '../../shared/utils/text-fitter.js';
import {
  buildVectorSvg,
  formatProductionDirectory,
  preloadDesignImages,
  renderHighResPngWithSharp,
  renderPdfWithPdfLib,
  type DivisionFlags,
  type RenderContext,
} from '../print-engine/print-engine.service.js';

export interface CsvParseSummary {
  rowCount: number;
  headers: string[];
  missingColumns: string[];
  validationErrors: string[];
  previewRows: Array<{
    rowIndex: number;
    values: Record<string, string>;
    warnings: string[];
  }>;
  allRows: Record<string, string>[];
}

export function validateCsvRows(
  buffer: Buffer,
  requiredColumns: string[],
  placeholders: PlaceholderRule[] = [],
  previewLimit = 6
): CsvParseSummary {
  const rows = parse(buffer, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as Record<string, string>[];

  if (rows.length === 0) {
    throw new Error('CSV contains zero data rows.');
  }
  if (rows.length > 2000) {
    throw new Error('CSV exceeds maximum 2,000 rows per job.');
  }

  const headers = Object.keys(rows[0]);
  const missingColumns = requiredColumns.filter((col) => !headers.includes(col));
  const validationErrors: string[] = [];

  rows.forEach((row, idx) => {
    for (const col of requiredColumns) {
      if (!row[col] || row[col].trim() === '') {
        validationErrors.push(`Row ${idx + 1}: missing required value for "${col}"`);
      }
    }
  });

  const previewRows = rows.slice(0, previewLimit).map((row, idx) => {
    const warnings: string[] = [];
    for (const rule of placeholders) {
      const value = row[rule.placeholder_key] ?? '';
      if (value) {
        const fitted = fitTextToPlaceholder(value, rule);
        if (fitted.overflowed) {
          warnings.push(
            `Row ${idx + 1} (${rule.placeholder_key}): reached min size ${rule.min_font_size}pt`
          );
        }
      }
    }
    return {
      rowIndex: idx + 1,
      values: row,
      warnings,
    };
  });

  return {
    rowCount: rows.length,
    headers,
    missingColumns,
    validationErrors: validationErrors.slice(0, 50),
    previewRows,
    allRows: rows,
  };
}

async function packZip(entries: Array<{ name: string; buffer: Buffer }>): Promise<Buffer> {
  const archive = archiver('zip', { zlib: { level: 6 } });
  const stream = new PassThrough();
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    stream.on('data', (c: Buffer) => chunks.push(c));
    stream.on('end', () => resolve(Buffer.concat(chunks)));
    stream.on('error', reject);
    archive.on('error', reject);
  });
  archive.pipe(stream);
  for (const e of entries) archive.append(e.buffer, { name: e.name });
  await archive.finalize();
  return done;
}

export const csvMergeService = {
  validateCsvRows,

  async compileProductionJobOutputs(params: {
    productionJobId: string;
    orderId: string;
    orderNumber: string;
    orderItemId: string;
    divisionFlags: DivisionFlags;
    dpi: number;
    bleedMm: number;
    design: CanvasDesignPayload;
    printZones?: PrintZoneSpec;
    placeholders?: PlaceholderRule[];
    uploadedArtworkPath?: string | null;
    csvUploadId?: string | null;
  }): Promise<{ outputDir: string; fileCount: number }> {
    const supabase = getSupabaseAdmin();
    const outputDir = formatProductionDirectory(params.orderNumber, params.divisionFlags.slug);

    await supabase
      .from('production_jobs')
      .update({ status: 'processing', output_directory: outputDir })
      .eq('id', params.productionJobId);

    const [uploadedArtwork, embeddedImages] = await Promise.all([
      params.uploadedArtworkPath
        ? downloadPrivateBuffer(STORAGE_BUCKETS.CUSTOMER_ARTWORK, params.uploadedArtworkPath)
        : Promise.resolve(null),
      preloadDesignImages(params.design),
    ]);

    const bleed = params.design.bleed_mm ?? params.bleedMm;
    const totalW = params.design.width_mm + bleed * 2;
    const createdFiles: Array<{
      file_kind: string;
      file_name: string;
      mime_type: string;
      size_bytes: number;
      storage_path: string;
    }> = [];

    if (!params.csvUploadId) {
      const ctx: RenderContext = {
        mode: 'production',
        dpi: params.dpi,
        divisionFlags: params.divisionFlags,
        printZones: params.printZones,
        placeholders: params.placeholders,
        uploadedArtwork,
        embeddedImages,
      };
      const svg = buildVectorSvg(params.design, ctx);
      const [pdfBuf, pngBuf] = await Promise.all([
        renderPdfWithPdfLib(params.design, ctx),
        renderHighResPngWithSharp(svg, totalW, params.dpi),
      ]);

      const pdfName = `${outputDir}_print.pdf`;
      const pngName = `${outputDir}_print.png`;
      const pdfPath = `${outputDir}/${pdfName}`;
      const pngPath = `${outputDir}/${pngName}`;

      await Promise.all([
        uploadPrivateBuffer(STORAGE_BUCKETS.PRODUCTION_FILES, pdfPath, pdfBuf, 'application/pdf'),
        uploadPrivateBuffer(STORAGE_BUCKETS.PRODUCTION_FILES, pngPath, pngBuf, 'image/png'),
      ]);

      createdFiles.push(
        { file_kind: 'print_pdf', file_name: pdfName, mime_type: 'application/pdf', size_bytes: pdfBuf.length, storage_path: pdfPath },
        { file_kind: 'print_png', file_name: pngName, mime_type: 'image/png', size_bytes: pngBuf.length, storage_path: pngPath }
      );

      if (uploadedArtwork && params.uploadedArtworkPath) {
        const ext = params.uploadedArtworkPath.split('.').pop() || 'bin';
        const masterName = `${outputDir}_master.${ext}`;
        const masterPath = `${outputDir}/${masterName}`;
        await uploadPrivateBuffer(STORAGE_BUCKETS.PRODUCTION_FILES, masterPath, uploadedArtwork.buffer, uploadedArtwork.mimeType);
        createdFiles.push({
          file_kind: 'master_upload',
          file_name: masterName,
          mime_type: uploadedArtwork.mimeType,
          size_bytes: uploadedArtwork.buffer.length,
          storage_path: masterPath,
        });
      }
    } else {
      const { data: csvRec } = await supabase
        .from('csv_uploads')
        .select('*')
        .eq('id', params.csvUploadId)
        .single();
      if (!csvRec) throw new Error('CSV upload record not found');

      const downloadedCsv = await downloadPrivateBuffer(STORAGE_BUCKETS.CUSTOMER_ARTWORK, csvRec.storage_path);
      if (!downloadedCsv) throw new Error('Unable to download CSV source file');

      await supabase.from('csv_uploads').update({ status: 'processing' }).eq('id', csvRec.id);
      const parsed = validateCsvRows(downloadedCsv.buffer, [], params.placeholders ?? []);
      const zipEntries: Array<{ name: string; buffer: Buffer }> = [];

      await supabase.from('csv_merge_outputs').delete().eq('csv_upload_id', csvRec.id);

      for (let i = 0; i < parsed.allRows.length; i++) {
        const row = parsed.allRows[i];
        const rowNum = i + 1;
        const pad = String(rowNum).padStart(4, '0');
        const ctx: RenderContext = {
          mode: 'production',
          dpi: params.dpi,
          divisionFlags: params.divisionFlags,
          printZones: params.printZones,
          placeholders: params.placeholders,
          rowValues: row,
          uploadedArtwork,
          embeddedImages,
        };

        const svg = buildVectorSvg(params.design, ctx);
        const [rowPdf, rowPng] = await Promise.all([
          renderPdfWithPdfLib(params.design, ctx),
          renderHighResPngWithSharp(svg, totalW, Math.min(params.dpi, 300)),
        ]);

        const tag = String(row.bib_number || row.recipient_name || `row-${pad}`)
          .replace(/[^a-zA-Z0-9_-]/g, '')
          .slice(0, 20);
        const pdfName = `row-${pad}_${tag}.pdf`;
        const pngName = `row-${pad}_${tag}.png`;
        const pdfRowPath = `${outputDir}/rows/${pdfName}`;
        const pngRowPath = `${outputDir}/rows/${pngName}`;

        await Promise.all([
          uploadPrivateBuffer(STORAGE_BUCKETS.PRODUCTION_FILES, pdfRowPath, rowPdf, 'application/pdf'),
          uploadPrivateBuffer(STORAGE_BUCKETS.PRODUCTION_FILES, pngRowPath, rowPng, 'image/png'),
        ]);

        await supabase.from('csv_merge_outputs').insert({
          csv_upload_id: csvRec.id,
          production_job_id: params.productionJobId,
          row_index: rowNum,
          row_data: row,
          pdf_storage_path: pdfRowPath,
          png_storage_path: pngRowPath,
          status: 'generated',
        });

        zipEntries.push({ name: pdfName, buffer: rowPdf }, { name: pngName, buffer: rowPng });
        if (i === 0) {
          createdFiles.push({
            file_kind: 'csv_row_pdf',
            file_name: `${outputDir}_row-0001.pdf`,
            mime_type: 'application/pdf',
            size_bytes: rowPdf.length,
            storage_path: pdfRowPath,
          });
        }
      }

      const zipBuf = await packZip(zipEntries);
      const zipName = `${outputDir}_csv-batch_${parsed.rowCount}-rows.zip`;
      const zipPath = `${outputDir}/${zipName}`;
      await uploadPrivateBuffer(STORAGE_BUCKETS.PRODUCTION_FILES, zipPath, zipBuf, 'application/zip');

      createdFiles.unshift({
        file_kind: 'csv_batch_zip',
        file_name: zipName,
        mime_type: 'application/zip',
        size_bytes: zipBuf.length,
        storage_path: zipPath,
      });

      await supabase.from('csv_uploads').update({ status: 'completed' }).eq('id', csvRec.id);
    }

    await supabase.from('production_files').delete().eq('production_job_id', params.productionJobId);
    if (createdFiles.length > 0) {
      await supabase.from('production_files').insert(
        createdFiles.map((f) => ({
          production_job_id: params.productionJobId,
          order_id: params.orderId,
          order_item_id: params.orderItemId,
          file_kind: f.file_kind,
          file_name: f.file_name,
          mime_type: f.mime_type,
          size_bytes: f.size_bytes,
          storage_bucket: STORAGE_BUCKETS.PRODUCTION_FILES,
          storage_path: f.storage_path,
          dpi: params.dpi,
          bleed_mm: bleed,
        }))
      );
    }

    await supabase
      .from('production_jobs')
      .update({ status: 'completed', completed_at: new Date().toISOString() })
      .eq('id', params.productionJobId);

    return { outputDir, fileCount: createdFiles.length };
  },
};
