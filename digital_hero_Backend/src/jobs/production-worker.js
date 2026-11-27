import { getSupabaseAdmin } from '../config/supabase.js';
import { csvMergeService } from '../modules/csv-merge/csv-merge.service.js';

export async function runProductionJobWorker(orderItemId) {
  const supabase = getSupabaseAdmin();

  const { data: job, error: jobErr } = await supabase
    .from('production_jobs')
    .select('*')
    .eq('order_item_id', orderItemId)
    .single();
  if (jobErr || !job) throw new Error('Production job not found');
  if (!job.is_unlocked) throw new Error('Production job is locked awaiting proof approval');

  const { data: item } = await supabase
    .from('order_items')
    .select(
      '*, order:orders(id, order_number), config:order_configurations(*), product:products(*, division:divisions(*)), template:templates(*, placeholders:template_placeholders(*)), uploaded:uploaded_artworks(storage_path)'
    )
    .eq('id', orderItemId)
    .single();
  if (!item) throw new Error('Order item not found for production worker');

  const { data: csvRow } = await supabase
    .from('csv_uploads')
    .select('id')
    .eq('order_item_id', orderItemId)
    .maybeSingle();

  const order = item.order;
  const cfg = Array.isArray(item.config) ? item.config[0] : item.config;
  const prod = item.product;
  const div = prod.division;
  const tpl = item.template;
  const uploaded = Array.isArray(item.uploaded) ? item.uploaded[0] : item.uploaded;

  return csvMergeService.compileProductionJobOutputs({
    productionJobId: job.id,
    orderId: order.id,
    orderNumber: order.order_number,
    orderItemId: item.id,
    divisionFlags: {
      slug: String(div.slug),
      supports_laser_layers: Boolean(div.supports_laser_layers),
      supports_monochrome_stamp: Boolean(div.supports_monochrome_stamp),
    },
    dpi: Number(cfg.output_dpi ?? prod.output_dpi ?? 300),
    bleedMm: Number(cfg.bleed_mm ?? prod.base_bleed_mm ?? 3),
    design: item.design_snapshot ?? {},
    printZones: tpl?.print_zones,
    placeholders: tpl?.placeholders,
    uploadedArtworkPath: uploaded?.storage_path ?? null,
    csvUploadId: csvRow?.id ?? null,
  });
}
