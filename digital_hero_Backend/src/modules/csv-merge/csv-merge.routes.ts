import type { FastifyInstance } from 'fastify';
import { STORAGE_BUCKETS, uploadPrivateBuffer } from '../../config/storage.js';
import { getSupabaseAdmin } from '../../config/supabase.js';
import { authenticate } from '../../middleware/authentication.js';
import { AppError } from '../../shared/errors/app-error.js';
import type { PlaceholderRule } from '../../shared/types/common.js';
import { csvMergeService } from './csv-merge.service.js';

export async function csvMergeRoutes(app: FastifyInstance): Promise<void> {
  app.post('/csv/validate', { preHandler: [authenticate] }, async (req, reply) => {
    const part = await req.file();
    if (!part) throw new AppError(400, 'CSV file is required');

    const buffer = await part.toBuffer();
    const templateField = part.fields?.template_id as { value?: string } | undefined;
    const templateId = templateField?.value;

    const supabase = getSupabaseAdmin();
    let requiredCols: string[] = [];
    let placeholders: PlaceholderRule[] = [];

    if (templateId) {
      const { data: tpl } = await supabase
        .from('templates')
        .select('csv_schema, placeholders:template_placeholders(*)')
        .eq('id', templateId)
        .single();
      if (tpl) {
        requiredCols = Array.isArray(tpl.csv_schema) ? (tpl.csv_schema as string[]) : [];
        placeholders = Array.isArray(tpl.placeholders) ? (tpl.placeholders as PlaceholderRule[]) : [];
      }
    }

    const summary = csvMergeService.validateCsvRows(buffer, requiredCols, placeholders, 8);
    if (summary.missingColumns.length > 0) {
      throw new AppError(
        400,
        `CSV missing required column(s): ${summary.missingColumns.join(', ')}`,
        { missing_columns: summary.missingColumns, headers: summary.headers }
      );
    }

    const safeName = part.filename.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `${req.actor!.id}/csv/${Date.now()}-${safeName}`;
    await uploadPrivateBuffer(STORAGE_BUCKETS.CUSTOMER_ARTWORK, storagePath, buffer, 'text/csv');

    const { data: uploadRow, error } = await supabase
      .from('csv_uploads')
      .insert({
        user_id: req.actor!.id,
        template_id: templateId || null,
        file_name: part.filename,
        storage_path: storagePath,
        row_count: summary.rowCount,
        headers: summary.headers,
        validation_errors: summary.validationErrors,
        status: 'validated',
      })
      .select('*')
      .single();

    if (error || !uploadRow) throw new AppError(500, error?.message ?? 'Failed to save CSV upload');

    await reply.status(201).send({
      success: true,
      data: {
        csv_upload: uploadRow,
        row_count: summary.rowCount,
        headers: summary.headers,
        validation_errors: summary.validationErrors,
        preview_rows: summary.previewRows,
      },
    });
  });
}
