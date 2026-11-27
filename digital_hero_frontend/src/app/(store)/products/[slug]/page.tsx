'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { ProductConfigurator } from '@/components/products/ProductConfigurator';
import { designService } from '@/services/design.service';
import { productService } from '@/services/product.service';
import type { CanvasDesignPayload, DesignMode, Orientation, Product, Template } from '@/types/domain';

interface UploadedArtworkPreview {
  id: string;
  file_name: string;
  size_bytes: number;
  mime_type: string;
  validation_notes: string;
  preview_url: string | null;
}

interface LoadedSavedDesign {
  template_id?: string | null;
  design_mode?: DesignMode;
  config_snapshot?: {
    width_mm?: number;
    height_mm?: number;
    quantity?: number;
    material_code?: string;
    finish_code?: string;
    orientation?: Orientation;
  };
  canvas_json?: CanvasDesignPayload;
  element_preview_urls?: Record<string, string>;
  uploaded_artworks?: UploadedArtworkPreview[];
}

function hydrateDesignPreviewUrls(design: LoadedSavedDesign | null): CanvasDesignPayload | null {
  if (!design?.canvas_json) return null;
  const map = design.element_preview_urls ?? {};
  const elements = (design.canvas_json.elements ?? []).map((el) => {
    if (el.type === 'image' && !el.preview_url && el.storage_path && map[el.storage_path]) {
      return { ...el, preview_url: map[el.storage_path] };
    }
    return el;
  });
  return { ...design.canvas_json, elements };
}

function ProductDetailInner() {
  const { slug } = useParams<{ slug: string }>();
  const search = useSearchParams();
  const designId = search.get('designId');

  const [product, setProduct] = useState<Product | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [savedDesign, setSavedDesign] = useState<LoadedSavedDesign | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setError(null);

    Promise.all([
      productService.getProductDetail(slug),
      designId ? designService.getDesign(designId).catch(() => null) : Promise.resolve(null),
    ])
      .then(([res, desRes]) => {
        if (!active) return;
        setProduct(res.product);
        setTemplates(res.templates);
        if (desRes?.design) setSavedDesign(desRes.design as LoadedSavedDesign);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Product not found');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, designId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12">
        <div className="h-96 animate-pulse rounded-2xl border border-rule bg-cream" />
      </div>
    );
  }
  if (!product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-sm text-red-700">
        {error || 'Product not found'}
      </div>
    );
  }

  const snap = savedDesign?.config_snapshot;
  const restoredCanvas = hydrateDesignPreviewUrls(savedDesign);
  const restoredUpload = savedDesign?.uploaded_artworks?.[0] ?? null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <ProductConfigurator
        key={`${product.id}:${designId ?? 'new'}`}
        product={product}
        templates={templates}
        initialWidth={Number(search.get('w')) || snap?.width_mm || undefined}
        initialHeight={Number(search.get('h')) || snap?.height_mm || undefined}
        initialQuantity={Number(search.get('q')) || snap?.quantity || undefined}
        initialMaterial={search.get('m') || snap?.material_code || undefined}
        initialFinish={search.get('f') || snap?.finish_code || undefined}
        initialOrientation={(search.get('o') as Orientation) || snap?.orientation || undefined}
        initialTemplateId={savedDesign?.template_id}
        initialMode={savedDesign?.design_mode}
        initialDesign={restoredCanvas}
        initialUploadedArt={restoredUpload}
      />
    </div>
  );
}

export default function ProductDetailPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-12 font-mono text-xs">Loading product configurator...</div>}>
      <ProductDetailInner />
    </Suspense>
  );
}
