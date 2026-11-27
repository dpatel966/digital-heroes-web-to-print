'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bookmark,
  CheckCircle2,
  FileSpreadsheet,
  FileUp,
  Paintbrush,
  ShoppingCart,
} from 'lucide-react';
import { FabricPrintDesigner } from '@/components/designer/FabricPrintDesigner';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';
import { usePricingCalculator } from '@/hooks/usePricingCalculator';
import { designService } from '@/services/design.service';
import { orderService } from '@/services/order.service';
import type {
  CanvasDesignPayload,
  DesignMode,
  Orientation,
  Product,
  Template,
} from '@/types/domain';
import { formatBytes, formatCurrency } from '@/utils/format';

export function ProductConfigurator({
  product,
  templates,
  initialWidth,
  initialHeight,
  initialQuantity,
  initialMaterial,
  initialFinish,
  initialOrientation,
  initialTemplateId,
  initialMode,
  initialDesign,
  initialUploadedArt,
}: {
  product: Product;
  templates: Template[];
  initialWidth?: number;
  initialHeight?: number;
  initialQuantity?: number;
  initialMaterial?: string;
  initialFinish?: string;
  initialOrientation?: Orientation;
  initialTemplateId?: string | null;
  initialMode?: DesignMode;
  initialDesign?: CanvasDesignPayload | null;
  initialUploadedArt?: {
    id: string;
    file_name: string;
    size_bytes: number;
    mime_type: string;
    validation_notes: string;
    preview_url: string | null;
  } | null;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const { addItem, store, tax } = useCart();

  const p = product.parameters;
  const [widthMm, setWidthMm] = useState(
    initialWidth && p && initialWidth >= p.min_width_mm && initialWidth <= p.max_width_mm
      ? initialWidth
      : p?.default_width_mm ?? 100
  );
  const [heightMm, setHeightMm] = useState(
    initialHeight && p && initialHeight >= p.min_height_mm && initialHeight <= p.max_height_mm
      ? initialHeight
      : p?.default_height_mm ?? 60
  );
  const [orientation, setOrientation] = useState<Orientation>(
    initialOrientation && p?.supported_orientations.includes(initialOrientation)
      ? initialOrientation
      : p?.supported_orientations[0] ?? 'landscape'
  );
  const [materialCode, setMaterialCode] = useState(
    product.materials.some((m) => m.code === initialMaterial)
      ? initialMaterial!
      : product.materials[0]?.code ?? ''
  );
  const [finishCode, setFinishCode] = useState(
    product.finishes.some((f) => f.code === initialFinish)
      ? initialFinish!
      : product.finishes[0]?.code ?? 'none'
  );
  const [quantity, setQuantity] = useState(
    initialQuantity && p && initialQuantity >= p.min_quantity && initialQuantity <= p.max_quantity
      ? initialQuantity
      : Math.max(p?.min_quantity ?? 10, 50)
  );

  const [designMode, setDesignMode] = useState<DesignMode>(
    initialMode ?? (product.allow_designer ? 'template' : 'upload')
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(
    initialTemplateId && templates.some((t) => t.id === initialTemplateId)
      ? initialTemplateId
      : templates[0]?.id ?? null
  );
  const [canvasPayload, setCanvasPayload] = useState<CanvasDesignPayload | null>(initialDesign ?? null);
  const [savingDesign, setSavingDesign] = useState(false);
  const [savingQuote, setSavingQuote] = useState(false);
  const [uploadedArt, setUploadedArt] = useState<{
    id: string;
    file_name: string;
    size_bytes: number;
    mime_type: string;
    validation_notes: string;
    preview_url: string | null;
  } | null>(initialUploadedArt ?? null);
  const [csvBatch, setCsvBatch] = useState<{
    csv_upload: { id: string; row_count: number };
    headers: string[];
    preview_rows: Array<{ rowIndex: number; values: Record<string, string>; warnings: string[] }>;
  } | null>(null);

  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadingCsv, setUploadingCsv] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const activeTemplate = templates.find((t) => t.id === selectedTemplateId) ?? null;

  const { breakdown, loading: pricingLoading, error: pricingError } = usePricingCalculator({
    productId: product.id,
    width_mm: widthMm,
    height_mm: heightMm,
    orientation,
    material_code: materialCode,
    finish_code: finishCode,
    quantity,
  });

  const handleUploadArtwork = async (file: File) => {
    if (!user) {
      setError('Sign in first to upload artwork files.');
      return;
    }
    setError(null);
    setUploadingFile(true);
    try {
      const res = await designService.uploadArtwork(file);
      const art = res.artwork as {
        id: string;
        file_name: string;
        size_bytes: number;
        mime_type: string;
        validation_notes: string;
      };
      setUploadedArt({ ...art, preview_url: res.preview_url });
      setNotice(`${art.file_name}: ${art.validation_notes}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Artwork upload failed');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleUploadCsv = async (file: File) => {
    if (!user) {
      setError('Sign in first to validate and upload CSV files.');
      return;
    }
    setError(null);
    setUploadingCsv(true);
    try {
      const res = await designService.validateCsv(file, selectedTemplateId ?? undefined);
      setCsvBatch(res);
      if (p && res.row_count >= p.min_quantity) setQuantity(res.row_count);
      setNotice(`CSV validated (${res.row_count} variable rows).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV validation failed');
    } finally {
      setUploadingCsv(false);
    }
  };

  const getDesignSnapshot = (): CanvasDesignPayload => {
    const raw = canvasPayload ?? {
      width_mm: widthMm,
      height_mm: heightMm,
      bleed_mm: product.base_bleed_mm,
      safe_margin_mm: product.safe_margin_mm,
      background_color: '#FFFFFF',
      elements: [],
    };
    return {
      ...raw,
      elements: (raw.elements ?? []).map((el) => {
        const persistent = { ...el };
        delete persistent.preview_url;
        return persistent;
      }),
    };
  };

  const handleSaveDesign = async () => {
    if (!user) {
      router.push(`/login?redirect=${encodeURIComponent(`/products/${product.slug}`)}`);
      return;
    }
    setError(null);
    setSavingDesign(true);
    try {
      const res = await designService.saveDesign({
        product_id: product.id,
        template_id: selectedTemplateId,
        title: `${product.name} (${widthMm}×${heightMm}mm)`,
        design_mode: designMode,
        config_snapshot: {
          width_mm: widthMm,
          height_mm: heightMm,
          orientation,
          material_code: materialCode,
          finish_code: finishCode,
          quantity,
        },
        canvas_json: getDesignSnapshot(),
        uploaded_artwork_id: uploadedArt?.id ?? null,
      });
      setNotice(`Design saved (Print Readiness: ${res.readiness.score}/100).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save design');
    } finally {
      setSavingDesign(false);
    }
  };

  const handleSaveQuote = async () => {
    if (!user) {
      router.push(`/login?redirect=${encodeURIComponent(`/products/${product.slug}`)}`);
      return;
    }
    setError(null);
    setSavingQuote(true);
    try {
      const res = await orderService.createOrder({
        as_quote: true,
        items: [
          {
            product_id: product.id,
            template_id: selectedTemplateId,
            uploaded_artwork_id: uploadedArt?.id ?? null,
            csv_upload_id: csvBatch?.csv_upload.id ?? null,
            design_mode: designMode,
            width_mm: widthMm,
            height_mm: heightMm,
            orientation,
            material_code: materialCode,
            finish_code: finishCode,
            quantity,
            design_payload: getDesignSnapshot(),
          },
        ],
      });
      router.push(`/customer/orders/${res.order.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create quote');
    } finally {
      setSavingQuote(false);
    }
  };

  const handleAddToCart = () => {
    if (!breakdown) return;
    if (designMode === 'upload' && !uploadedArt) {
      setError('Upload your finished artwork file or switch to the Fabric.js designer.');
      return;
    }
    addItem({
      product,
      template_id: selectedTemplateId,
      uploaded_artwork_id: uploadedArt?.id ?? null,
      uploaded_file_name: uploadedArt?.file_name ?? null,
      csv_upload_id: csvBatch?.csv_upload.id ?? null,
      csv_row_count: csvBatch?.csv_upload.row_count ?? 0,
      design_mode: designMode,
      width_mm: widthMm,
      height_mm: heightMm,
      orientation,
      material_code: materialCode,
      finish_code: finishCode,
      quantity,
      design_payload: getDesignSnapshot(),
      breakdown,
    });
    router.push('/customer/orders?cart=open');
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-rule pb-5">
        <div>
          <Link href="/products" className="font-mono text-xs text-forest hover:underline">
            ← {product.division?.name ?? 'All Products'}
          </Link>
          <h1 className="mt-1 font-display text-3xl font-bold">{product.name}</h1>
          <p className="mt-1 text-sm text-obsidian/75">{product.description}</p>
        </div>
        <div className="rounded-xl border border-rule bg-cream px-5 py-3 text-right">
          <div className="font-mono text-[11px] uppercase text-obsidian/60">
            Total ({tax.tax_label} Incl.)
          </div>
          <div className="font-display text-2xl font-bold">
            {pricingLoading
              ? '...'
              : breakdown
              ? formatCurrency(breakdown.total_gross, store.currency_symbol)
              : '—'}
          </div>
          {breakdown && (
            <div className="font-mono text-xs text-forest">
              {formatCurrency(breakdown.unit_gross_incl_tax, store.currency_symbol)}/unit ·{' '}
              {breakdown.volume_discount_percent}% tier discount
            </div>
          )}
        </div>
      </div>

      {(error || pricingError) && (
        <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">
          {error || pricingError}
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {notice}
        </div>
      )}

      {/* Configuration Controls */}
      <section className="rounded-2xl border border-rule bg-cream p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold">1. Configure Dimensions, Stock & Volume</h2>
          <span className="font-mono text-xs text-obsidian/60">
            {product.base_bleed_mm}mm Bleed · {product.safe_margin_mm}mm Safe · {product.output_dpi} DPI
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <label className="block font-mono text-xs text-obsidian/70">Width (mm)</label>
            <input
              type="number"
              min={p?.min_width_mm}
              max={p?.max_width_mm}
              step={p?.size_step_mm ?? 5}
              value={widthMm}
              onChange={(e) => setWidthMm(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block font-mono text-xs text-obsidian/70">Height (mm)</label>
            <input
              type="number"
              min={p?.min_height_mm}
              max={p?.max_height_mm}
              step={p?.size_step_mm ?? 5}
              value={heightMm}
              onChange={(e) => setHeightMm(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block font-mono text-xs text-obsidian/70">Orientation</label>
            <select
              value={orientation}
              onChange={(e) => setOrientation(e.target.value as Orientation)}
              className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 text-sm"
            >
              {(p?.supported_orientations ?? ['landscape']).map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-mono text-xs text-obsidian/70">Material</label>
            <select
              value={materialCode}
              onChange={(e) => setMaterialCode(e.target.value)}
              className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 text-sm"
            >
              {product.materials.map((m) => (
                <option key={m.code} value={m.code}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-mono text-xs text-obsidian/70">Finish</label>
            <select
              value={finishCode}
              onChange={(e) => setFinishCode(e.target.value)}
              className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 text-sm"
            >
              {product.finishes.map((f) => (
                <option key={f.code} value={f.code}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-mono text-xs text-obsidian/70">Quantity</label>
            <input
              type="number"
              min={p?.min_quantity ?? 1}
              max={p?.max_quantity ?? 50000}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
              className="mt-1 w-full rounded-lg border border-rule bg-white px-3 py-2 font-mono text-sm font-semibold"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(p?.size_presets ?? []).map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setWidthMm(preset.width_mm);
                  setHeightMm(preset.height_mm);
                }}
                className={`rounded border px-2.5 py-1 font-mono text-xs ${
                  widthMm === preset.width_mm && heightMm === preset.height_mm
                    ? 'border-forest bg-forest text-white'
                    : 'border-rule bg-white'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {product.volume_discounts.map((v) => (
              <button
                key={v.min_quantity}
                type="button"
                onClick={() => setQuantity(v.min_quantity)}
                className={`rounded border px-2.5 py-1 font-mono text-xs ${
                  quantity >= v.min_quantity
                    ? 'border-copper-bright/40 bg-copper/10 text-obsidian'
                    : 'border-rule bg-white text-obsidian/60'
                }`}
              >
                {v.min_quantity}+ ({v.discount_percent}% off)
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Designer vs Upload + CSV */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-lg font-bold">2. Artwork Designer & Print Bounds</h2>
          <div className="inline-flex rounded-lg border border-rule bg-cream p-1">
            {product.allow_designer && (
              <button
                type="button"
                onClick={() => setDesignMode('template')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold ${
                  designMode === 'template' ? 'bg-obsidian text-white' : 'text-obsidian/70'
                }`}
              >
                <Paintbrush className="h-3.5 w-3.5" /> Fabric.js Designer
              </button>
            )}
            {product.allow_upload && (
              <button
                type="button"
                onClick={() => setDesignMode('upload')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold ${
                  designMode === 'upload' ? 'bg-obsidian text-white' : 'text-obsidian/70'
                }`}
              >
                <FileUp className="h-3.5 w-3.5" /> Upload Artwork (PDF/SVG/AI/PNG)
              </button>
            )}
          </div>
        </div>

        {designMode === 'template' ? (
          <div className="space-y-4">
            {templates.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {templates.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTemplateId(t.id)}
                    className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
                      selectedTemplateId === t.id ? 'border-forest bg-forest text-white' : 'border-rule bg-white'
                    }`}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            )}

            <FabricPrintDesigner
              key={activeTemplate?.id ?? 'freeform'}
              product={product}
              widthMm={widthMm}
              heightMm={heightMm}
              placeholders={activeTemplate?.placeholders ?? []}
              printZones={activeTemplate?.print_zones}
              initialDesign={canvasPayload ?? initialDesign}
              isAuthenticated={Boolean(user)}
              onChange={setCanvasPayload}
            />
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-obsidian/30 bg-cream p-8 text-center space-y-4">
            <FileUp className="mx-auto h-9 w-9 text-copper-bright" />
            <div>
              <h3 className="font-display text-lg font-bold">Upload Print-Ready Artwork</h3>
              <p className="mt-1 text-xs text-obsidian/70">
                Supports PDF, SVG, AI, PNG, JPG ({product.output_dpi} DPI, {product.base_bleed_mm}mm bleed).
              </p>
            </div>
            {!user ? (
              <Link
                href={`/login?redirect=${encodeURIComponent(`/products/${product.slug}`)}`}
                className="inline-flex rounded-lg bg-copper-bright px-5 py-2.5 text-sm font-semibold text-white"
              >
                Sign In to Upload Artwork
              </Link>
            ) : (
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-obsidian px-5 py-2.5 text-sm font-semibold text-white">
                {uploadingFile ? 'Uploading & Verifying...' : 'Select File'}
                <input
                  type="file"
                  accept=".pdf,.svg,.ai,.png,.jpg,.jpeg"
                  disabled={uploadingFile}
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadArtwork(f);
                  }}
                />
              </label>
            )}

            {uploadedArt && (
              <div className="mx-auto max-w-md rounded-xl border border-emerald-300 bg-white p-4 text-left text-xs space-y-2">
                {uploadedArt.preview_url &&
                  (uploadedArt.mime_type.startsWith('image/') ||
                    uploadedArt.file_name.toLowerCase().endsWith('.svg')) && (
                    <img
                      src={uploadedArt.preview_url}
                      alt={uploadedArt.file_name}
                      className="max-h-44 w-full rounded-lg border border-rule bg-stonebase object-contain p-2"
                    />
                  )}
                <div className="flex justify-between font-semibold text-emerald-900">
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="h-4 w-4" /> {uploadedArt.file_name}
                  </span>
                  <span className="font-mono">{formatBytes(uploadedArt.size_bytes)}</span>
                </div>
                <p className="text-obsidian/70">{uploadedArt.validation_notes}</p>
              </div>
            )}
          </div>
        )}

        {product.allow_csv_merge && (
          <div className="rounded-2xl border border-rule bg-cream p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <FileSpreadsheet className="mt-0.5 h-5 w-5 text-forest" />
                <div>
                  <h3 className="font-display text-base font-bold">CSV Variable-Data Merge</h3>
                  <p className="text-xs text-obsidian/70">
                    Required headers:{' '}
                    <code className="font-mono">
                      {(activeTemplate?.csv_schema ?? ['bib_number', 'participant_name']).join(', ')}
                    </code>
                  </p>
                </div>
              </div>
              <label
                className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border border-forest bg-white px-4 py-2 text-xs font-semibold text-forest ${
                  !user ? 'opacity-60' : ''
                }`}
              >
                {uploadingCsv ? 'Validating CSV...' : 'Upload CSV'}
                <input
                  type="file"
                  accept=".csv,text/csv"
                  disabled={!user || uploadingCsv}
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadCsv(f);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            {csvBatch && (
              <div className="overflow-x-auto rounded-lg border border-rule bg-white">
                <div className="border-b border-rule bg-emerald-50 px-3 py-2 font-mono text-xs text-emerald-900">
                  ✓ {csvBatch.csv_upload.row_count} rows ready for server batch generation
                </div>
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-rule font-mono">
                    <tr>
                      <th className="px-3 py-2">Row</th>
                      {csvBatch.headers.map((h) => (
                        <th key={h} className="px-3 py-2">{h}</th>
                      ))}
                      <th className="px-3 py-2">Fit Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {csvBatch.preview_rows.map((r) => (
                      <tr key={r.rowIndex} className="border-b border-rule last:border-none">
                        <td className="px-3 py-2 font-mono">#{r.rowIndex}</td>
                        {csvBatch.headers.map((h) => (
                          <td key={h} className="px-3 py-2">{r.values[h]}</td>
                        ))}
                        <td className="px-3 py-2 font-mono text-[11px]">
                          {r.warnings.length ? (
                            <span className="text-amber-700">{r.warnings[0]}</span>
                          ) : (
                            <span className="text-forest">Fits OK</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>

      <div className="sticky bottom-3 z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-obsidian/20 bg-obsidian px-5 py-4 text-white shadow-xl">
        <div>
          <div className="font-mono text-xs text-stonebase/70">
            {widthMm}×{heightMm}mm · Qty {quantity} · {materialCode}
          </div>
          <div className="font-display text-xl font-bold">
            {breakdown ? formatCurrency(breakdown.total_gross, store.currency_symbol) : '—'}
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={savingDesign}
            onClick={handleSaveDesign}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 px-4 py-2.5 text-xs font-semibold hover:bg-white/10 disabled:opacity-50"
          >
            <Bookmark className="h-4 w-4" /> {savingDesign ? 'Saving...' : 'Save Design'}
          </button>
          <button
            type="button"
            disabled={savingQuote}
            onClick={handleSaveQuote}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 px-4 py-2.5 text-xs font-semibold hover:bg-white/10 disabled:opacity-50"
          >
            {savingQuote ? 'Saving Quote...' : 'Save as Quote'}
          </button>
          <button
            type="button"
            disabled={!breakdown}
            onClick={handleAddToCart}
            className="inline-flex items-center gap-2 rounded-lg bg-copper-bright px-5 py-2.5 text-sm font-semibold text-white hover:bg-copper disabled:opacity-50"
          >
            <ShoppingCart className="h-4 w-4" /> Add to Cart & Checkout
          </button>
        </div>
      </div>
    </div>
  );
}
