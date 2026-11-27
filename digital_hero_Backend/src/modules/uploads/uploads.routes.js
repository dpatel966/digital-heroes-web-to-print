import { Router } from 'express';
import multer from 'multer';
import { PDFDocument } from 'pdf-lib';
import sharp from 'sharp';
import {
  STORAGE_BUCKETS,
  createSignedDownloadUrl,
  uploadPrivateBuffer,
} from '../../config/storage.js';
import { getSupabaseAdmin } from '../../config/supabase.js';
import { asyncHandler } from '../../middleware/async-handler.js';
import { authenticate } from '../../middleware/authentication.js';
import { AppError } from '../../shared/errors/app-error.js';

const ALLOWED_EXT = new Set(['pdf', 'svg', 'ai', 'png', 'jpg', 'jpeg']);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});

export function uploadsRoutes() {
  const router = Router();

  router.post(
    '/uploads/artwork',
    authenticate,
    upload.single('file'),
    asyncHandler(async (req, res) => {
      const file = req.file;
      if (!file) throw new AppError(400, 'No file field received');

      const buffer = file.buffer;
      if (!buffer || buffer.length === 0) throw new AppError(400, 'Uploaded file is empty');
      if (buffer.length > 50 * 1024 * 1024) throw new AppError(400, 'File exceeds 50 MB limit');

      const ext = (file.originalname.split('.').pop() || '').toLowerCase();
      if (!ALLOWED_EXT.has(ext)) {
        throw new AppError(400, 'Unsupported file type. Allowed: PDF, SVG, AI, PNG, JPG.');
      }

      let widthPx = null;
      let heightPx = null;
      let processingStatus = 'verified';
      let validationNotes = 'Verified print upload';

      if (ext === 'png' || ext === 'jpg' || ext === 'jpeg') {
        const meta = await sharp(buffer).metadata();
        widthPx = meta.width ?? null;
        heightPx = meta.height ?? null;
        validationNotes = `Raster verified (${widthPx}x${heightPx}px)`;
      } else if (ext === 'pdf') {
        const header = buffer.subarray(0, 5).toString('ascii');
        if (header !== '%PDF-') {
          throw new AppError(400, 'Invalid PDF file signature');
        }
        const pdf = await PDFDocument.load(buffer, { ignoreEncryption: true });
        const firstPage = pdf.getPages()[0];
        const { width, height } = firstPage.getSize();
        validationNotes = `PDF verified (${pdf.getPageCount()} page(s), ${Math.round(
          (width * 25.4) / 72
        )}x${Math.round((height * 25.4) / 72)}mm)`;
      } else if (ext === 'svg') {
        const text = buffer.toString('utf8');
        if (!text.includes('<svg')) {
          throw new AppError(400, 'Invalid SVG markup');
        }
        validationNotes = 'Vector SVG validated';
      } else if (ext === 'ai') {
        const head = buffer.subarray(0, 12).toString('ascii');
        if (head.startsWith('%PDF-')) {
          const pdf = await PDFDocument.load(buffer, { ignoreEncryption: true });
          validationNotes = `PDF-compatible AI verified (${pdf.getPageCount()} artboard(s))`;
        } else if (head.startsWith('%!PS-Adobe')) {
          processingStatus = 'preserved_master';
          validationNotes =
            'Legacy PostScript .ai master preserved intact for pre-press RIP (preview rasterization requires Ghostscript)';
        } else {
          throw new AppError(400, 'Unrecognized .ai file signature');
        }
      }

      const mimeMap = {
        pdf: 'application/pdf',
        svg: 'image/svg+xml',
        ai: 'application/postscript',
        png: 'image/png',
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
      };
      const mimeType = mimeMap[ext] ?? file.mimetype;
      const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
      const storagePath = `${req.actor.id}/uploads/${Date.now()}-${safeName}`;

      await uploadPrivateBuffer(STORAGE_BUCKETS.CUSTOMER_ARTWORK, storagePath, buffer, mimeType);

      const supabase = getSupabaseAdmin();
      const { data: record, error } = await supabase
        .from('uploaded_artworks')
        .insert({
          user_id: req.actor.id,
          file_name: file.originalname,
          file_ext: ext,
          mime_type: mimeType,
          size_bytes: buffer.length,
          storage_bucket: STORAGE_BUCKETS.CUSTOMER_ARTWORK,
          storage_path: storagePath,
          width_px: widthPx,
          height_px: heightPx,
          processing_status: processingStatus,
          validation_notes: validationNotes,
        })
        .select('*')
        .single();

      if (error || !record) throw new AppError(500, error?.message ?? 'Failed to record upload');

      const previewUrl = await createSignedDownloadUrl(STORAGE_BUCKETS.CUSTOMER_ARTWORK, storagePath, 3600);
      res.status(201).json({
        success: true,
        data: { artwork: record, preview_url: previewUrl },
      });
    })
  );

  return router;
}
