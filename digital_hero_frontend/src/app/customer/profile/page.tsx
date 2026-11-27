'use client';

import React, { useEffect, useState } from 'react';
import { RoleGuard } from '@/components/common/RoleGuard';
import { useAuth } from '@/contexts/AuthContext';
import { authService } from '@/services/auth.service';

export default function CustomerProfilePage() {
  return (
    <RoleGuard>
      <ProfileInner />
    </RoleGuard>
  );
}

function ProfileInner() {
  const { profile, refreshProfile } = useAuth();
  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    company_name: '',
    line1: '',
    city: '',
    state: '',
    postal_code: '',
  });
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setForm({
        full_name: profile.full_name || '',
        phone: profile.phone || '',
        company_name: profile.company_name || '',
        line1: profile.default_shipping_address?.line1 || '',
        city: profile.default_shipping_address?.city || '',
        state: profile.default_shipping_address?.state || '',
        postal_code: profile.default_shipping_address?.postal_code || '',
      });
    }
  }, [profile]);

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const addr = {
        name: form.full_name,
        line1: form.line1,
        city: form.city,
        state: form.state,
        postal_code: form.postal_code,
        country: 'India',
        phone: form.phone,
      };
      await authService.updateMe({
        full_name: form.full_name,
        phone: form.phone,
        company_name: form.company_name,
        default_shipping_address: addr,
        default_billing_address: addr,
      });
      await refreshProfile();
      setSavedMsg('Profile & default shipping address updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <h1 className="font-display text-3xl font-bold">Account & Profile Settings</h1>
      {savedMsg && <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900">{savedMsg}</div>}
      {error && <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-900">{error}</div>}
      <form onSubmit={onSave} className="rounded-2xl border border-rule bg-cream p-6 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <input required placeholder="Full Name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="rounded-lg border border-rule bg-white px-3 py-2 text-sm" />
          <input placeholder="Company" value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} className="rounded-lg border border-rule bg-white px-3 py-2 text-sm" />
          <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-lg border border-rule bg-white px-3 py-2 text-sm" />
          <input placeholder="Street Address" value={form.line1} onChange={(e) => setForm({ ...form, line1: e.target.value })} className="rounded-lg border border-rule bg-white px-3 py-2 text-sm" />
          <input placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="rounded-lg border border-rule bg-white px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-2">
            <input placeholder="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="rounded-lg border border-rule bg-white px-3 py-2 text-sm" />
            <input placeholder="PIN" value={form.postal_code} onChange={(e) => setForm({ ...form, postal_code: e.target.value })} className="rounded-lg border border-rule bg-white px-3 py-2 font-mono text-sm" />
          </div>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-obsidian px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          {saving ? 'Saving Profile...' : 'Save Profile'}
        </button>
      </form>
    </div>
  );
}
