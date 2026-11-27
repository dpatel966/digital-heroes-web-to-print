export type RoleCode = 'visitor' | 'customer' | 'admin';
export type PipelineStatus = 'QUOTE' | 'ORDER' | 'ARTWORK' | 'PROOF' | 'PRODUCTION' | 'COMPLETED';
export type Orientation = 'landscape' | 'portrait' | 'square';
export type DesignMode = 'template' | 'upload';

export interface StoreSettings {
  id: number;
  business_name: string;
  support_email: string;
  currency_code: string;
  currency_symbol: string;
  default_tax_code: string;
}

export interface TaxSettings {
  tax_code: string;
  tax_label: string;
  rate_percent: number;
  inclusive_display: boolean;
}

export interface Division {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  sort_order: number;
  default_bleed_mm: number;
  default_dpi: number;
  supports_csv_merge: boolean;
  supports_laser_layers: boolean;
  supports_monochrome_stamp: boolean;
  hero_image_url: string;
}

export interface ProductMaterial {
  id: string;
  code: string;
  name: string;
  thickness_mm: number | null;
  multiplier: number;
  is_default: boolean;
}

export interface ProductFinish {
  id: string;
  code: string;
  name: string;
  unit_surcharge: number;
  is_default: boolean;
}

export interface VolumeDiscount {
  id?: string;
  min_quantity: number;
  discount_percent: number;
}

export interface ProductParameters {
  min_width_mm: number;
  max_width_mm: number;
  min_height_mm: number;
  max_height_mm: number;
  default_width_mm: number;
  default_height_mm: number;
  size_step_mm: number;
  size_presets: Array<{ label: string; width_mm: number; height_mm: number }>;
  supported_orientations: Orientation[];
  min_quantity: number;
  max_quantity: number;
  allow_custom_dimensions: boolean;
}

export interface Product {
  id: string;
  division_id: string;
  category_id: string | null;
  slug: string;
  name: string;
  summary: string;
  description: string;
  base_bleed_mm: number;
  safe_margin_mm: number;
  output_dpi: number;
  allow_designer: boolean;
  allow_upload: boolean;
  allow_csv_merge: boolean;
  is_active: boolean;
  division?: Division;
  parameters?: ProductParameters | null;
  pricing_rule?: {
    base_setup_fee: number;
    base_rate_per_sq_cm: number;
    min_unit_price: number;
    is_demo_pricing: boolean;
  } | null;
  materials: ProductMaterial[];
  finishes: ProductFinish[];
  volume_discounts: VolumeDiscount[];
}

export interface ExclusionZone {
  id: string;
  shape: 'circle' | 'rect';
  x_mm: number;
  y_mm: number;
  r_mm?: number;
  width_mm?: number;
  height_mm?: number;
}

export interface PrintZoneSpec {
  bleed_mm: number;
  trim_width_mm: number;
  trim_height_mm: number;
  safe_inset_mm: number;
  exclusion_zones?: ExclusionZone[];
}

export interface PlaceholderRule {
  id: string;
  placeholder_key: string;
  label: string;
  x_mm: number;
  y_mm: number;
  width_mm: number;
  height_mm: number;
  min_font_size: number;
  max_font_size: number;
  shrink_to_fit: boolean;
  min_tracking: number;
  max_tracking: number;
  text_align: 'left' | 'center' | 'right';
  font_family: string;
  color_hex: string;
}

export interface Template {
  id: string;
  product_id: string;
  slug: string;
  name: string;
  description: string;
  thumbnail_url: string;
  print_zones: PrintZoneSpec;
  csv_schema: string[];
  placeholders: PlaceholderRule[];
}

export interface GalleryItem {
  id: string;
  division_id: string;
  product_id: string | null;
  title: string;
  spec_summary: string;
  material_tag: string;
  dimensions_label: string;
  image_url: string;
  division?: { id: string; slug: string; name: string };
  product?: { id: string; slug: string; name: string } | null;
}

export interface CanvasElement {
  id: string;
  type: 'text' | 'image' | 'rect' | 'circle';
  placeholderKey?: string;
  x_mm: number;
  y_mm: number;
  width_mm: number;
  height_mm: number;
  rotation_deg?: number;
  text?: string;
  font_family?: string;
  font_size_pt?: number;
  color?: string;
  fill?: string;
  align?: 'left' | 'center' | 'right';
  storage_path?: string;
  preview_url?: string;
  allow_bleed?: boolean;
}

export interface CanvasDesignPayload {
  width_mm: number;
  height_mm: number;
  bleed_mm: number;
  safe_margin_mm: number;
  background_color: string;
  elements: CanvasElement[];
  placeholder_values?: Record<string, string>;
}

export interface PriceBreakdown {
  currency_code: string;
  currency_symbol: string;
  tax_label: string;
  tax_rate_percent: number;
  is_demo_pricing: boolean;
  area_sq_cm: number;
  quantity: number;
  material_name: string;
  finish_name: string;
  base_unit_net: number;
  volume_discount_percent: number;
  discounted_unit_net: number;
  unit_gross_incl_tax: number;
  subtotal_net: number;
  discount_savings: number;
  tax_amount: number;
  total_gross: number;
  next_tier: {
    min_quantity: number;
    discount_percent: number;
    units_needed: number;
  } | null;
}
