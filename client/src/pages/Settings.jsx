import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { Settings as SettingsIcon, CheckCircle } from 'lucide-react';

const Settings = () => {
  const [businessName, setBusinessName] = useState('');
  const [invoicePrefix, setInvoicePrefix] = useState('');
  const [defaultPaymentTerms, setDefaultPaymentTerms] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    api.get('/settings').then((res) => {
      if (res.success) {
        setBusinessName(res.data.business?.name || '');
        setInvoicePrefix(res.data.business?.invoicePrefix || 'INV-');
        setDefaultPaymentTerms(res.data.settings?.defaultPaymentTerms || 'Due upon receipt');
      }
      setLoading(false);
    });
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMsg('');
    try {
      const res = await api.patch('/settings', {
        businessName,
        invoicePrefix,
        defaultPaymentTerms
      });
      if (res.success) {
        setSuccessMsg('Settings updated successfully.');
      }
    } catch (err) {
      alert('Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Business Settings</h1>
        <p className="text-sm text-slate-500 mt-0.5">Configure organization defaults, prefixes, and terms.</p>
      </div>

      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center space-x-2">
          <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 space-y-6">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Business Name</label>
          <input
            type="text"
            required
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Invoice Number Prefix</label>
          <input
            type="text"
            required
            value={invoicePrefix}
            onChange={(e) => setInvoicePrefix(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
          />
          <p className="text-[11px] text-slate-400 mt-1">e.g. "INV-", "BILL-"</p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Default Payment Terms</label>
          <input
            type="text"
            value={defaultPaymentTerms}
            onChange={(e) => setDefaultPaymentTerms(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex justify-end pt-4 border-t border-slate-100">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition shadow-sm disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default Settings;
