'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { productService } from '@/services/product.service';
import type {
  CanvasDesignPayload,
  DesignMode,
  Orientation,
  PriceBreakdown,
  Product,
  StoreSettings,
  TaxSettings,
} from '@/types/domain';

export interface CartLineItem {
  id: string;
  product: Product;
  template_id: string | null;
  uploaded_artwork_id: string | null;
  uploaded_file_name?: string | null;
  csv_upload_id: string | null;
  csv_row_count: number;
  design_mode: DesignMode;
  width_mm: number;
  height_mm: number;
  orientation: Orientation;
  material_code: string;
  finish_code: string;
  quantity: number;
  design_payload: CanvasDesignPayload;
  breakdown: PriceBreakdown;
}

const DEFAULT_STORE: StoreSettings = {
  id: 1,
  business_name: 'Digital Heroes Print House',
  support_email: 'orders@digitalheroes.co.in',
  currency_code: 'INR',
  currency_symbol: '₹',
  default_tax_code: 'IN_GST_18',
};

const DEFAULT_TAX: TaxSettings = {
  tax_code: 'IN_GST_18',
  tax_label: 'GST',
  rate_percent: 18,
  inclusive_display: true,
};

const STORAGE_KEY = 'dh_next_cart_v1';

interface CartContextValue {
  items: CartLineItem[];
  store: StoreSettings;
  tax: TaxSettings;
  addItem: (item: Omit<CartLineItem, 'id'>) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
  totals: {
    subtotalNet: number;
    discountSavings: number;
    taxAmount: number;
    totalGross: number;
  };
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [store, setStore] = useState<StoreSettings>(DEFAULT_STORE);
  const [tax, setTax] = useState<TaxSettings>(DEFAULT_TAX);
  const [items, setItems] = useState<CartLineItem[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setItems(JSON.parse(saved) as CartLineItem[]);
    } catch {
      // ignore storage read errors
    }
    productService
      .getSettings()
      .then((res) => {
        if (res.store) setStore(res.store);
        if (res.active_tax) setTax(res.active_tax);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage write errors
    }
  }, [items]);

  const addItem = (item: Omit<CartLineItem, 'id'>) => {
    setItems((prev) => [...prev, { ...item, id: `ci_${Date.now()}_${Math.random().toString(36).slice(2, 6)}` }]);
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const clearCart = () => setItems([]);

  const totals = items.reduce(
    (acc, it) => ({
      subtotalNet: Number((acc.subtotalNet + it.breakdown.subtotal_net).toFixed(2)),
      discountSavings: Number((acc.discountSavings + it.breakdown.discount_savings).toFixed(2)),
      taxAmount: Number((acc.taxAmount + it.breakdown.tax_amount).toFixed(2)),
      totalGross: Number((acc.totalGross + it.breakdown.total_gross).toFixed(2)),
    }),
    { subtotalNet: 0, discountSavings: 0, taxAmount: 0, totalGross: 0 }
  );

  return (
    <CartContext.Provider value={{ items, store, tax, addItem, removeItem, clearCart, totals }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
