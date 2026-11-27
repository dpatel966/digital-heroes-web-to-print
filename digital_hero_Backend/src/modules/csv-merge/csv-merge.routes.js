import { Router } from 'express';
import multer from 'multer';
import { STORAGE_BUCKETS, uploadPrivateBuffer } from '../../config/storage.js';
import { getSupabaseAdmin } from '../../config/supabase.js';
import { asyncHandler } from '../../middleware/async-handler.js';
import { authenticate } from '../../middleware/authentication.js';
import { AppError } from '../../shared/errors/app-error.js';
import { csvMergeService } from './csv-merge.service.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});

export function csvMergeRoutes() {
  const router = Router();

  router.post(
    '/csv/validate',
    authenticate,
    upload.single('file'),
    asyncHandler(async (req, res) => {
      const file = req.file;
      if (!file) throw new AppError(400, 'CSV file is required');

      const buffer = file.buffer;
      const templateId = req.body?.template_id;

      const supabase = getSupabaseAdmin();
      let requiredCols = [];
      let placeholders = [];

      if (templateId) {
        const { data: tpl } = await supabase
          .from('templates')
          .select('csv_schema, placeholders:template_placeholders(*)')
          .eq('id', templateId)
          .single();
        if (tpl) {
          requiredCols = Array.isArray(tpl.csv_schema) ? tpl.csv_schema : [];
          placeholders = Array.isArray(tpl.placeholders) ? tpl.placeholders : [];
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

      const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
      const storagePath = `${req.actor.id}/csv/${Date.now()}-${safeName}`;
      await uploadPrivateBuffer(STORAGE_BUCKETS.CUSTOMER_ARTWORK, storagePath, buffer, 'text/csv');

      const { data: uploadRow, error } = await supabase
        .from('csv_uploads')
        .insert({
          user_id: req.actor.id,
          template_id: templateId || null,
          file_name: file.originalname,
          storage_path: storagePath,
          row_count: summary.rowCount,
          headers: summary.headers,
          validation_errors: summary.validationErrors,
          status: 'validated',
        })
        .select('*')
        .single();

      if (error || !uploadRow) throw new AppError(500, error?.message ?? 'Failed to save CSV upload');

      res.status(201).json({
        success: true,
        data: {
          csv_upload: uploadRow,
          row_count: summary.rowCount,
          headers: summary.headers,
          validation_errors: summary.validationErrors,
          preview_rows: summary.previewRows,
        },
      });
    })
  );

  return router;
}
