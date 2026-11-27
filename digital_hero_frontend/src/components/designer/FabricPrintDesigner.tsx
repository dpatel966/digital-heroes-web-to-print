'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, Circle, FabricImage, FabricObject, Rect, Textbox } from 'fabric';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  ImagePlus,
  Layers,
  Lock,
  Plus,
  Trash2,
  Type,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { designService } from '@/services/design.service';
import type {
  CanvasDesignPayload,
  CanvasElement,
  PlaceholderRule,
  PrintZoneSpec,
  Product,
} from '@/types/domain';
import {
  clampElementToZone,
  computeClientReadiness,
  fitTextToRule,
} from '@/utils/print-constraints';

interface Props {
  product: Product;
  widthMm: number;
  heightMm: number;
  placeholders: PlaceholderRule[];
  printZones?: PrintZoneSpec;
  initialDesign?: CanvasDesignPayload | null;
  isAuthenticated: boolean;
  onChange: (payload: CanvasDesignPayload) => void;
}

type FabricMetaObj = FabricObject & {
  dhId?: string;
  dhType?: CanvasElement['type'];
  dhPlaceholderKey?: string;
  dhGuide?: boolean;
  dhStoragePath?: string;
  dhPreviewUrl?: string;
};

const SWATCHES = ['#111318', '#FFFFFF', '#1B4332', '#2D6A4F', '#C87D32', '#D95D24', '#DC2626'];

export function FabricPrintDesigner({
  product,
  widthMm,
  heightMm,
  placeholders,
  printZones,
  initialDesign,
  isAuthenticated,
  onChange,
}: Props) {
  const elRef = useRef<HTMLCanvasElement | null>(null);
  const fabricRef = useRef<Canvas | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const bleedMm = product.base_bleed_mm;
  const safeMm = printZones?.safe_inset_mm ?? product.safe_margin_mm;
  const totalWidthMm = widthMm + bleedMm * 2;
  const totalHeightMm = heightMm + bleedMm * 2;

  const [zoom, setZoom] = useState(1);
  const basePxPerMm = useMemo(
    () => Math.min(520 / Math.max(totalWidthMm, 1), 350 / Math.max(totalHeightMm, 1)),
    [totalWidthMm, totalHeightMm]
  );

  const effectiveZone: PrintZoneSpec = useMemo(
    () => ({
      bleed_mm: bleedMm,
      trim_width_mm: widthMm,
      trim_height_mm: heightMm,
      safe_inset_mm: safeMm,
      exclusion_zones: printZones?.exclusion_zones ?? [],
    }),
    [bleedMm, widthMm, heightMm, safeMm, printZones]
  );

  const [bgColor, setBgColor] = useState(initialDesign?.background_color ?? '#FFFFFF');
  const [placeholderValues, setPlaceholderValues] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const p of placeholders) {
      map[p.placeholder_key] = initialDesign?.placeholder_values?.[p.placeholder_key] ?? p.label;
    }
    return map;
  });
  const [proofPreview, setProofPreview] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState<CanvasElement['type'] | null>(null);
  const [selectedText, setSelectedText] = useState('');
  const [selectedFont, setSelectedFont] = useState('Space Grotesk');
  const [selectedColor, setSelectedColor] = useState('#111318');
  const [selectedFontSize, setSelectedFontSize] = useState(18);
  const [selectedAngle, setSelectedAngle] = useState(0);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [latestPayload, setLatestPayload] = useState<CanvasDesignPayload>({
    width_mm: widthMm,
    height_mm: heightMm,
    bleed_mm: bleedMm,
    safe_margin_mm: safeMm,
    background_color: initialDesign?.background_color ?? '#FFFFFF',
    elements: initialDesign?.elements ?? [],
    placeholder_values: initialDesign?.placeholder_values ?? {},
  });

  const syncState = (fc: Canvas, nextBg = bgColor, nextVals = placeholderValues) => {
    const elements: CanvasElement[] = [];
    for (const obj of fc.getObjects()) {
      const m = obj as FabricMetaObj;
      if (m.dhGuide) continue;
      const xMm = (m.left ?? 0) / basePxPerMm - bleedMm;
      const yMm = (m.top ?? 0) / basePxPerMm - bleedMm;
      const wMm = ((m.width ?? 20) * (m.scaleX ?? 1)) / basePxPerMm;
      const hMm = ((m.height ?? 20) * (m.scaleY ?? 1)) / basePxPerMm;

      elements.push(
        clampElementToZone(
          {
            id: m.dhId || `el_${Math.random().toString(36).slice(2, 7)}`,
            type: m.dhType || 'rect',
            placeholderKey: m.dhPlaceholderKey,
            x_mm: xMm,
            y_mm: yMm,
            width_mm: wMm,
            height_mm: hMm,
            rotation_deg: Math.round(m.angle ?? 0),
            text: m instanceof Textbox ? m.text : undefined,
            font_family: m instanceof Textbox ? String(m.fontFamily) : undefined,
            font_size_pt:
              m instanceof Textbox
                ? Number(((m.fontSize ?? 14) / (basePxPerMm * (25.4 / 72))).toFixed(1))
                : undefined,
            color: typeof m.fill === 'string' ? m.fill : '#111318',
            fill: m.dhType === 'rect' || m.dhType === 'circle' ? String(m.fill ?? '') : undefined,
            align: m instanceof Textbox ? (m.textAlign as 'left' | 'center' | 'right') : undefined,
            storage_path: m.dhStoragePath,
            preview_url: m.dhPreviewUrl,
          },
          effectiveZone
        )
      );
    }

    const nextPayload: CanvasDesignPayload = {
      width_mm: widthMm,
      height_mm: heightMm,
      bleed_mm: bleedMm,
      safe_margin_mm: safeMm,
      background_color: nextBg,
      elements,
      placeholder_values: nextVals,
    };
    setLatestPayload(nextPayload);
    onChangeRef.current(nextPayload);
  };

  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    let disposed = false;

    const fc = new Canvas(el, {
      width: Math.round(totalWidthMm * basePxPerMm),
      height: Math.round(totalHeightMm * basePxPerMm),
      backgroundColor: bgColor,
      preserveObjectStacking: true,
    });
    fabricRef.current = fc;

    const bringGuidesToFront = () => {
      for (const obj of fc.getObjects()) {
        if ((obj as FabricMetaObj).dhGuide) {
          fc.bringObjectToFront(obj);
        }
      }
    };

    const seed: CanvasElement[] =
      initialDesign?.elements && initialDesign.elements.length > 0
        ? initialDesign.elements
        : placeholders.map((rule) => ({
            id: rule.id,
            type: 'text' as const,
            placeholderKey: rule.placeholder_key,
            x_mm: rule.x_mm,
            y_mm: rule.y_mm,
            width_mm: rule.width_mm,
            height_mm: rule.height_mm,
            text: placeholderValues[rule.placeholder_key] ?? rule.label,
            font_family: rule.font_family,
            font_size_pt: rule.max_font_size,
            color: rule.color_hex,
            align: rule.text_align,
          }));

    for (const item of seed) {
      if (item.type === 'text') {
        const rule = placeholders.find((p) => p.placeholder_key === item.placeholderKey);
        const fitted = rule
          ? fitTextToRule(item.text ?? '', rule)
          : { fontSizePt: item.font_size_pt ?? 16, letterSpacingEm: 0 };
        const tb = new Textbox(item.text || 'Text', {
          left: (bleedMm + item.x_mm) * basePxPerMm,
          top: (bleedMm + item.y_mm) * basePxPerMm,
          width: Math.max(30, item.width_mm * basePxPerMm),
          fontSize: Math.max(9, fitted.fontSizePt * (25.4 / 72) * basePxPerMm),
          fontFamily: item.font_family || 'Space Grotesk',
          fill: item.color || '#111318',
          textAlign: item.align || 'center',
          charSpacing: Math.round(fitted.letterSpacingEm * 1000),
          angle: item.rotation_deg ?? 0,
        }) as FabricMetaObj;
        tb.dhId = item.id;
        tb.dhType = 'text';
        tb.dhPlaceholderKey = item.placeholderKey;
        fc.add(tb);
      } else if (item.type === 'rect') {
        const r = new Rect({
          left: (bleedMm + item.x_mm) * basePxPerMm,
          top: (bleedMm + item.y_mm) * basePxPerMm,
          width: item.width_mm * basePxPerMm,
          height: item.height_mm * basePxPerMm,
          fill: item.fill || '#1B4332',
          angle: item.rotation_deg ?? 0,
        }) as FabricMetaObj;
        r.dhId = item.id;
        r.dhType = 'rect';
        fc.add(r);
      } else if (item.type === 'circle') {
        const radPx = (Math.min(item.width_mm, item.height_mm) / 2) * basePxPerMm;
        const cir = new Circle({
          left: (bleedMm + item.x_mm) * basePxPerMm,
          top: (bleedMm + item.y_mm) * basePxPerMm,
          radius: Math.max(6, radPx),
          fill: item.fill || '#C87D32',
          angle: item.rotation_deg ?? 0,
        }) as FabricMetaObj;
        cir.dhId = item.id;
        cir.dhType = 'circle';
        fc.add(cir);
      } else if (item.type === 'image' && (item.storage_path || item.preview_url)) {
        const placeholderBox = new Rect({
          left: (bleedMm + item.x_mm) * basePxPerMm,
          top: (bleedMm + item.y_mm) * basePxPerMm,
          width: Math.max(16, item.width_mm * basePxPerMm),
          height: Math.max(16, item.height_mm * basePxPerMm),
          fill: '#EAE6DC',
          stroke: '#1B4332',
          strokeWidth: 1,
          angle: item.rotation_deg ?? 0,
        }) as FabricMetaObj;
        placeholderBox.dhId = item.id;
        placeholderBox.dhType = 'image';
        placeholderBox.dhStoragePath = item.storage_path;
        placeholderBox.dhPreviewUrl = item.preview_url;
        fc.add(placeholderBox);

        if (item.preview_url) {
          const url = item.preview_url;
          FabricImage.fromURL(url, { crossOrigin: 'anonymous' })
            .then((img) => {
              if (disposed || !fabricRef.current) return;
              const stillExists = fc.getObjects().includes(placeholderBox);
              if (!stillExists) return;

              const boxW = (placeholderBox.width ?? 16) * (placeholderBox.scaleX ?? 1);
              const boxH = (placeholderBox.height ?? 16) * (placeholderBox.scaleY ?? 1);
              img.set({
                left: placeholderBox.left ?? (bleedMm + item.x_mm) * basePxPerMm,
                top: placeholderBox.top ?? (bleedMm + item.y_mm) * basePxPerMm,
                scaleX: boxW / Math.max(img.width || 1, 1),
                scaleY: boxH / Math.max(img.height || 1, 1),
                angle: placeholderBox.angle ?? item.rotation_deg ?? 0,
              });
              const metaImg = img as FabricMetaObj;
              metaImg.dhId = item.id;
              metaImg.dhType = 'image';
              metaImg.dhStoragePath = item.storage_path;
              metaImg.dhPreviewUrl = url;

              fc.remove(placeholderBox);
              fc.add(img);
              bringGuidesToFront();
              fc.requestRenderAll();
              syncState(fc);
            })
            .catch(() => {
              // Keep safe placeholder box if signed URL fails to render in canvas
            });
        }
      }
    }

    // Printable guides (Trim, Safe Zone, Exclusion Zones)
    const trimRect = new Rect({
      left: bleedMm * basePxPerMm,
      top: bleedMm * basePxPerMm,
      width: widthMm * basePxPerMm,
      height: heightMm * basePxPerMm,
      fill: 'transparent',
      stroke: '#111318',
      strokeWidth: 1.5,
      selectable: false,
      evented: false,
    }) as FabricMetaObj;
    trimRect.dhGuide = true;

    const safeRect = new Rect({
      left: (bleedMm + safeMm) * basePxPerMm,
      top: (bleedMm + safeMm) * basePxPerMm,
      width: Math.max(6, (widthMm - safeMm * 2) * basePxPerMm),
      height: Math.max(6, (heightMm - safeMm * 2) * basePxPerMm),
      fill: 'transparent',
      stroke: '#2D6A4F',
      strokeWidth: 1,
      strokeDashArray: [5, 4],
      selectable: false,
      evented: false,
    }) as FabricMetaObj;
    safeRect.dhGuide = true;
    fc.add(trimRect, safeRect);

    for (const ez of effectiveZone.exclusion_zones ?? []) {
      if (ez.shape === 'circle') {
        const r = (ez.r_mm ?? 4) * basePxPerMm;
        const c = new Circle({
          left: (bleedMm + ez.x_mm) * basePxPerMm - r,
          top: (bleedMm + ez.y_mm) * basePxPerMm - r,
          radius: r,
          fill: 'rgba(220,38,38,0.16)',
          stroke: '#DC2626',
          strokeWidth: 1,
          selectable: false,
          evented: false,
        }) as FabricMetaObj;
        c.dhGuide = true;
        fc.add(c);
      } else {
        const rc = new Rect({
          left: (bleedMm + ez.x_mm) * basePxPerMm,
          top: (bleedMm + ez.y_mm) * basePxPerMm,
          width: (ez.width_mm ?? 10) * basePxPerMm,
          height: (ez.height_mm ?? 6) * basePxPerMm,
          fill: 'rgba(220,38,38,0.16)',
          stroke: '#DC2626',
          strokeWidth: 1,
          selectable: false,
          evented: false,
        }) as FabricMetaObj;
        rc.dhGuide = true;
        fc.add(rc);
      }
    }

    const minL = (bleedMm + safeMm) * basePxPerMm;
    const minT = (bleedMm + safeMm) * basePxPerMm;
    const maxR = (bleedMm + widthMm - safeMm) * basePxPerMm;
    const maxB = (bleedMm + heightMm - safeMm) * basePxPerMm;

    const clampTarget = (obj: FabricObject) => {
      const w = (obj.width ?? 20) * (obj.scaleX ?? 1);
      const h = (obj.height ?? 20) * (obj.scaleY ?? 1);
      if (w > maxR - minL && obj.width) obj.set('scaleX', Math.max(8, maxR - minL) / obj.width);
      if (h > maxB - minT && obj.height) obj.set('scaleY', Math.max(8, maxB - minT) / obj.height);
      const cw = (obj.width ?? 20) * (obj.scaleX ?? 1);
      const ch = (obj.height ?? 20) * (obj.scaleY ?? 1);
      obj.set({
        left: Math.min(Math.max(minL, obj.left ?? minL), maxR - cw),
        top: Math.min(Math.max(minT, obj.top ?? minT), maxB - ch),
      });
      obj.setCoords();
    };

    fc.on('object:moving', (e) => e.target && clampTarget(e.target));
    fc.on('object:scaling', (e) => e.target && clampTarget(e.target));
    fc.on('object:modified', () => syncState(fc));

    const onSelect = () => {
      const active = fc.getActiveObject() as FabricMetaObj | undefined;
      if (!active || active.dhGuide) {
        setSelectedId(null);
        setSelectedType(null);
        return;
      }
      setSelectedId(active.dhId ?? 'obj');
      setSelectedType(active.dhType ?? (active instanceof Textbox ? 'text' : 'rect'));
      setSelectedColor(typeof active.fill === 'string' ? active.fill : '#111318');
      setSelectedAngle(Math.round(active.angle ?? 0));
      if (active instanceof Textbox) {
        setSelectedText(active.text ?? '');
        setSelectedFont(String(active.fontFamily || 'Space Grotesk'));
        setSelectedFontSize(Math.round((active.fontSize ?? 18) / (basePxPerMm * (25.4 / 72))));
      } else {
        setSelectedText('');
      }
    };

    fc.on('selection:created', onSelect);
    fc.on('selection:updated', onSelect);
    fc.on('selection:cleared', () => {
      setSelectedId(null);
      setSelectedType(null);
    });

    syncState(fc);
    return () => {
      disposed = true;
      void fc.dispose();
      fabricRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [widthMm, heightMm, bleedMm, safeMm, basePxPerMm]);

  useEffect(() => {
    const fc = fabricRef.current;
    if (!fc) return;
    fc.backgroundColor = bgColor;
    fc.requestRenderAll();
    syncState(fc, bgColor, placeholderValues);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bgColor]);

  useEffect(() => {
    const fc = fabricRef.current;
    if (!fc) return;
    for (const o of fc.getObjects()) {
      const m = o as FabricMetaObj;
      if (m.dhGuide) m.visible = !proofPreview;
    }
    fc.discardActiveObject();
    fc.requestRenderAll();
  }, [proofPreview]);

  const handlePlaceholderChange = (rule: PlaceholderRule, val: string) => {
    const next = { ...placeholderValues, [rule.placeholder_key]: val };
    setPlaceholderValues(next);
    const fc = fabricRef.current;
    if (!fc) return;
    const tb = fc
      .getObjects()
      .find((o) => (o as FabricMetaObj).dhPlaceholderKey === rule.placeholder_key) as
      | (Textbox & FabricMetaObj)
      | undefined;
    if (tb) {
      const fit = fitTextToRule(val, rule);
      tb.set({
        text: val,
        fontSize: Math.max(9, fit.fontSizePt * (25.4 / 72) * basePxPerMm),
        charSpacing: Math.round(fit.letterSpacingEm * 1000),
      });
      tb.setCoords();
      fc.requestRenderAll();
      syncState(fc, bgColor, next);
    }
  };

  const addText = () => {
    const fc = fabricRef.current;
    if (!fc) return;
    const tb = new Textbox('Custom Print Text', {
      left: (bleedMm + safeMm + 4) * basePxPerMm,
      top: (bleedMm + safeMm + 4) * basePxPerMm,
      width: Math.max(50, (widthMm - safeMm * 2 - 8) * basePxPerMm),
      fontSize: Math.max(12, 16 * (25.4 / 72) * basePxPerMm),
      fontFamily: 'Space Grotesk',
      fill: '#111318',
      textAlign: 'center',
    }) as FabricMetaObj;
    tb.dhId = `txt_${Date.now()}`;
    tb.dhType = 'text';
    fc.add(tb);
    fc.setActiveObject(tb);
    fc.requestRenderAll();
    syncState(fc);
  };

  const addRect = () => {
    const fc = fabricRef.current;
    if (!fc) return;
    const r = new Rect({
      left: (bleedMm + safeMm) * basePxPerMm,
      top: (bleedMm + safeMm) * basePxPerMm,
      width: Math.max(24, (widthMm - safeMm * 2) * basePxPerMm),
      height: Math.max(14, 12 * basePxPerMm),
      fill: '#1B4332',
    }) as FabricMetaObj;
    r.dhId = `rect_${Date.now()}`;
    r.dhType = 'rect';
    fc.add(r);
    fc.sendObjectToBack(r);
    fc.setActiveObject(r);
    fc.requestRenderAll();
    syncState(fc);
  };

  const addCircle = () => {
    const fc = fabricRef.current;
    if (!fc) return;
    const rad = Math.max(10, Math.min(widthMm - safeMm * 2, heightMm - safeMm * 2) * 0.16 * basePxPerMm);
    const cir = new Circle({
      left: (bleedMm + safeMm + 6) * basePxPerMm,
      top: (bleedMm + safeMm + 6) * basePxPerMm,
      radius: rad,
      fill: '#C87D32',
    }) as FabricMetaObj;
    cir.dhId = `cir_${Date.now()}`;
    cir.dhType = 'circle';
    fc.add(cir);
    fc.setActiveObject(cir);
    fc.requestRenderAll();
    syncState(fc);
  };

  const handleUploadLogo = async (file: File) => {
    if (!isAuthenticated) {
      setUploadError('Sign in first to place custom logo assets on the canvas.');
      return;
    }
    setUploadError(null);
    setUploadingLogo(true);
    try {
      const res = await designService.uploadArtwork(file);
      const fc = fabricRef.current;
      if (fc && res.preview_url) {
        const img = await FabricImage.fromURL(res.preview_url, { crossOrigin: 'anonymous' });
        const maxSide = Math.min(widthMm - safeMm * 2, heightMm - safeMm * 2) * 0.45 * basePxPerMm;
        const scale = Math.min(maxSide / (img.width || 200), maxSide / (img.height || 200));
        img.set({
          left: (bleedMm + safeMm + 4) * basePxPerMm,
          top: (bleedMm + safeMm + 4) * basePxPerMm,
          scaleX: scale,
          scaleY: scale,
        });
        const m = img as FabricMetaObj;
        m.dhId = `img_${Date.now()}`;
        m.dhType = 'image';
        m.dhStoragePath = String(res.artwork.storage_path ?? '');
        m.dhPreviewUrl = res.preview_url;
        fc.add(img);
        for (const o of fc.getObjects()) {
          if ((o as FabricMetaObj).dhGuide) fc.bringObjectToFront(o);
        }
        fc.setActiveObject(img);
        fc.requestRenderAll();
        syncState(fc);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to upload and place logo.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const updateSelected = (patch: {
    text?: string;
    fill?: string;
    fontFamily?: string;
    fontSizePt?: number;
    angle?: number;
  }) => {
    const fc = fabricRef.current;
    const active = fc?.getActiveObject() as FabricMetaObj | undefined;
    if (!fc || !active || active.dhGuide) return;
    if (patch.text !== undefined && active instanceof Textbox) {
      active.set('text', patch.text);
      setSelectedText(patch.text);
    }
    if (patch.fill !== undefined) {
      active.set('fill', patch.fill);
      setSelectedColor(patch.fill);
    }
    if (patch.fontFamily !== undefined && active instanceof Textbox) {
      active.set('fontFamily', patch.fontFamily);
      setSelectedFont(patch.fontFamily);
    }
    if (patch.fontSizePt !== undefined && active instanceof Textbox) {
      active.set('fontSize', Math.max(8, patch.fontSizePt * (25.4 / 72) * basePxPerMm));
      setSelectedFontSize(patch.fontSizePt);
    }
    if (patch.angle !== undefined) {
      active.set('angle', patch.angle);
      setSelectedAngle(patch.angle);
    }
    active.setCoords();
    fc.requestRenderAll();
    syncState(fc);
  };

  const shiftLayer = (dir: 'up' | 'down') => {
    const fc = fabricRef.current;
    const active = fc?.getActiveObject();
    if (!fc || !active) return;
    if (dir === 'up') fc.bringObjectForward(active);
    else fc.sendObjectBackwards(active);
    fc.requestRenderAll();
    syncState(fc);
  };

  const removeSelected = () => {
    const fc = fabricRef.current;
    const active = fc?.getActiveObject() as FabricMetaObj | undefined;
    if (!fc || !active || active.dhGuide) return;
    fc.remove(active);
    setSelectedId(null);
    fc.requestRenderAll();
    syncState(fc);
  };

  const readiness = useMemo(
    () => computeClientReadiness(latestPayload, effectiveZone),
    [latestPayload, effectiveZone]
  );

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rule bg-cream px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={addText}
              className="inline-flex items-center gap-1.5 rounded-md border border-rule bg-white px-3 py-1.5 text-xs font-semibold hover:border-obsidian"
            >
              <Type className="h-3.5 w-3.5" /> Text
            </button>
            <button
              type="button"
              onClick={addRect}
              className="inline-flex items-center gap-1.5 rounded-md border border-rule bg-white px-3 py-1.5 text-xs font-semibold hover:border-obsidian"
            >
              <Plus className="h-3.5 w-3.5" /> Rect
            </button>
            <button
              type="button"
              onClick={addCircle}
              className="inline-flex items-center gap-1.5 rounded-md border border-rule bg-white px-3 py-1.5 text-xs font-semibold hover:border-obsidian"
            >
              <Plus className="h-3.5 w-3.5" /> Circle
            </button>
            <label
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-rule bg-white px-3 py-1.5 text-xs font-semibold hover:border-obsidian ${
                !isAuthenticated ? 'opacity-50' : ''
              }`}
            >
              <ImagePlus className="h-3.5 w-3.5" />
              {uploadingLogo ? 'Uploading...' : 'Logo'}
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.svg"
                disabled={!isAuthenticated || uploadingLogo}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleUploadLogo(f);
                  e.target.value = '';
                }}
              />
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out"
              className="rounded border border-rule bg-white p-1.5"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="font-mono text-xs">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in"
              className="rounded border border-rule bg-white p-1.5"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setProofPreview((p) => !p)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                proofPreview ? 'bg-forest text-white' : 'border border-rule bg-white'
              }`}
            >
              {proofPreview ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {proofPreview ? 'Guides' : 'Proof Preview'}
            </button>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center overflow-auto rounded-xl border border-rule bg-stonebase/80 p-5 industrial-grid">
          <div style={{ transform: `scale(${zoom})`, transformOrigin: 'center' }} className="shadow-md border border-obsidian/20 bg-white">
            <canvas ref={elRef} />
          </div>
          <div className="mt-3 flex flex-wrap justify-center gap-4 font-mono text-[11px] text-obsidian/70">
            <span className="inline-flex items-center gap-1">
              <Lock className="h-3 w-3 text-forest" /> Clamped to {safeMm}mm Safe Margin
            </span>
            <span>Trim {widthMm}×{heightMm}mm</span>
            <span>Bleed {bleedMm}mm</span>
          </div>
        </div>

        {uploadError && (
          <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-2.5 text-xs text-red-900">
            {uploadError}
          </div>
        )}

        {readiness.exclusionConflict && (
          <div className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Element overlaps mounting / pin exclusion zone. Move artwork clear of red markers.
          </div>
        )}
      </div>

      <div className="space-y-4 lg:col-span-5">
        <div className="rounded-xl border border-rule bg-white p-4">
          <div className="flex items-center justify-between font-mono text-xs">
            <span className="uppercase text-obsidian/60">Print-Readiness Score</span>
            <span className="font-bold text-forest">{readiness.score}/100</span>
          </div>
          <div className="mt-2 space-y-1 text-xs">
            {readiness.checks.map((c) => (
              <div key={c.label} className={c.passed ? 'text-obsidian/80' : 'text-red-700 font-medium'}>
                {c.passed ? '✓' : '!'} {c.label}
              </div>
            ))}
          </div>
        </div>

        {placeholders.length > 0 && (
          <div className="rounded-xl border border-rule bg-cream p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-forest" />
              <h4 className="font-display text-sm font-bold">Template Placeholders (Shrink-to-Fit)</h4>
            </div>
            {placeholders.map((rule) => {
              const fit = fitTextToRule(placeholderValues[rule.placeholder_key] ?? '', rule);
              return (
                <div key={rule.id}>
                  <div className="flex justify-between text-xs">
                    <label className="font-medium">{rule.label}</label>
                    <span className="font-mono text-[11px] text-obsidian/60">
                      {fit.fontSizePt}pt ({rule.min_font_size}–{rule.max_font_size}pt)
                    </span>
                  </div>
                  <input
                    type="text"
                    value={placeholderValues[rule.placeholder_key] ?? ''}
                    onChange={(e) => handlePlaceholderChange(rule, e.target.value)}
                    className="mt-1 w-full rounded-md border border-rule bg-white px-3 py-1.5 text-sm"
                  />
                </div>
              );
            })}
          </div>
        )}

        <div className="rounded-xl border border-rule bg-cream p-4 space-y-4">
          <div>
            <label className="block font-mono text-xs uppercase text-obsidian/60">Substrate Fill</label>
            <div className="mt-2 flex flex-wrap gap-2">
              {SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Set substrate color ${hex}`}
                  onClick={() => setBgColor(hex)}
                  className={`h-7 w-7 rounded-full border-2 ${
                    bgColor === hex ? 'border-copper-bright scale-110' : 'border-rule'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          {selectedId ? (
            <div className="border-t border-rule pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold uppercase text-forest">Selected Object</span>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => shiftLayer('up')} aria-label="Bring layer forward" className="rounded border border-rule bg-white p-1" title="Bring Forward">
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => shiftLayer('down')} aria-label="Send layer backward" className="rounded border border-rule bg-white p-1" title="Send Backward">
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={removeSelected} aria-label="Delete selected object" className="rounded p-1 text-red-700 hover:bg-red-50" title="Delete">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {selectedType === 'text' && (
                <>
                  <input
                    type="text"
                    value={selectedText}
                    onChange={(e) => updateSelected({ text: e.target.value })}
                    className="w-full rounded-md border border-rule bg-white px-2.5 py-1.5 text-sm"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      aria-label="Font family"
                      value={selectedFont}
                      onChange={(e) => updateSelected({ fontFamily: e.target.value })}
                      className="rounded-md border border-rule bg-white px-2 py-1.5 text-xs"
                    >
                      <option value="Space Grotesk">Space Grotesk</option>
                      <option value="Inter">Inter</option>
                      <option value="JetBrains Mono">JetBrains Mono</option>
                    </select>
                    <input
                      aria-label="Font size in points"
                      type="number"
                      min={6}
                      max={120}
                      value={selectedFontSize}
                      onChange={(e) => updateSelected({ fontSizePt: Number(e.target.value) })}
                      className="rounded-md border border-rule bg-white px-2 py-1.5 font-mono text-xs"
                    />
                  </div>
                </>
              )}

              <div className="flex flex-wrap gap-2">
                {SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Set object color ${hex}`}
                    onClick={() => updateSelected({ fill: hex })}
                    className={`h-6 w-6 rounded-full border ${
                      selectedColor === hex ? 'ring-2 ring-copper-bright' : 'border-rule'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>

              <div>
                <label className="flex justify-between text-xs text-obsidian/70">
                  <span>Rotation</span>
                  <span className="font-mono">{selectedAngle}°</span>
                </label>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={selectedAngle}
                  onChange={(e) => updateSelected({ angle: Number(e.target.value) })}
                  className="mt-1 w-full accent-forest"
                />
              </div>
            </div>
          ) : (
            <p className="border-t border-rule pt-3 text-xs text-obsidian/60">
              Select any object on canvas to edit, reorder layers, resize, or rotate.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
