export type RoleCode = 'visitor' | 'customer' | 'admin';

export type PipelineStatus =
  | 'QUOTE'
  | 'ORDER'
  | 'ARTWORK'
  | 'PROOF'
  | 'PRODUCTION'
  | 'COMPLETED';

export type PaymentStatus = 'unpaid' | 'pending' | 'paid' | 'refunded' | 'failed';
export type ProofStatus = 'pending_review' | 'changes_requested' | 'approved' | 'superseded';
export type DesignMode = 'template' | 'upload';
export type Orientation = 'landscape' | 'portrait' | 'square';

export interface AuthenticatedActor {
  id: string;
  email: string;
  fullName: string;
  roles: RoleCode[];
  primaryRole: RoleCode;
  isActive: boolean;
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
  id?: string;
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
  font_weight?: 'normal' | 'bold';
  letter_spacing_em?: number;
  color?: string;
  fill?: string;
  stroke?: string;
  stroke_width_mm?: number;
  align?: 'left' | 'center' | 'right';
  storage_path?: string;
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
