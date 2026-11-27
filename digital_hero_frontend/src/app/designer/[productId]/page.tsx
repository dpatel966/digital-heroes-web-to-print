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

function DedicatedDesignerInner() {
  const { productId } = useParams<{ productId: string }>();
  const search = useSearchParams();
  const designId = search.get('designId');

  const [product, setProduct] = useState<Product | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [savedDesign, setSavedDesign] = useState<LoadedSavedDesign | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!productId) return;
    let active = true;
    setLoading(true);
    setError(null);

    async function load() {
      let detail: { product: Product; templates: Template[] };
      try {
        detail = await productService.getProductDetail(productId);
      } catch {
        const all = await productService.listProducts();
        const match = all.products.find((p) => p.id === productId || p.slug === productId);
        if (!match) throw new Error('Product studio not found.');
        detail = await productService.getProductDetail(match.slug);
      }

      const desRes = designId ? await designService.getDesign(designId).catch(() => null) : null;
      if (!active) return;
      setProduct(detail.product);
      setTemplates(detail.templates);
      if (desRes?.design) setSavedDesign(desRes.design as LoadedSavedDesign);
    }

    load()
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to open product studio.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [productId, designId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 font-mono text-xs">
        Opening Fabric.js studio...
      </div>
    );
  }
  if (!product) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-sm text-red-700">
        {error || 'Product studio not found.'}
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
        initialWidth={snap?.width_mm}
        initialHeight={snap?.height_mm}
        initialQuantity={snap?.quantity}
        initialMaterial={snap?.material_code}
        initialFinish={snap?.finish_code}
        initialOrientation={snap?.orientation}
        initialTemplateId={savedDesign?.template_id}
        initialMode={savedDesign?.design_mode}
        initialDesign={restoredCanvas}
        initialUploadedArt={restoredUpload}
      />
    </div>
  );
}

export default function DedicatedDesignerPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-12 font-mono text-xs">Opening Fabric.js studio...</div>}>
      <DedicatedDesignerInner />
    </Suspense>
  );
}
