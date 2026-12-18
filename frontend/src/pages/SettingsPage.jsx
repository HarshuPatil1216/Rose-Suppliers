import { useCallback, useEffect, useState } from 'react';
import { Database, Lock, Plus, Save, Upload } from 'lucide-react';
import { apiDownload, apiGet, apiPost, apiPut } from '../lib/api';
import { formatINR } from '../lib/format';
import { useToast } from '../context/ToastContext';

export default function SettingsPage() {
  const { showToast } = useToast();
  const [settings, setSettings] = useState(null);
  const [products, setProducts] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [saving, setSaving] = useState(false);

  const [newProduct, setNewProduct] = useState({
    name: '',
    defaultUnit: 'BUNDLES',
    defaultRate: '',
  });

  const loadAll = useCallback(async () => {
    try {
      const [s, p, logs] = await Promise.all([
        apiGet('/settings'),
        apiGet('/products'),
        apiGet('/audit-logs'),
      ]);
      setSettings(s);
      setProducts(p);
      setAuditLogs(logs);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await apiPut('/settings', {
        businessName: settings.businessName,
        ownerName: settings.ownerName,
        businessAddress: settings.businessAddress,
        contactNumber: settings.contactNumber,
        contactEmail: settings.contactEmail,
        invoicePrefix: settings.invoicePrefix,
        defaultUnit: settings.defaultUnit,
        logoDataUrl: settings.logoDataUrl || '',
      });
      setSettings(updated);
      showToast('Business settings saved.');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 750 * 1024) {
      showToast('Please choose an image smaller than 750 KB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setSettings((prev) => ({ ...prev, logoDataUrl: reader.result }));
    };
    reader.readAsDataURL(file);
  };

  const handleAddProduct = async (e) => {
    e.preventDefault();
    try {
      await apiPost('/products', {
        name: newProduct.name,
        defaultUnit: newProduct.defaultUnit,
        defaultRate: Number(newProduct.defaultRate),
        active: true,
      });
      showToast(`Added rose variety: ${newProduct.name}`);
      setNewProduct({ name: '', defaultUnit: 'BUNDLES', defaultRate: '' });
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleToggleProduct = async (prod) => {
    try {
      await apiPut(`/products/${prod.id}`, {
        name: prod.name,
        defaultUnit: prod.defaultUnit,
        defaultRate: prod.defaultRate,
        active: !prod.active,
      });
      showToast(`${prod.name} is now ${!prod.active ? 'active' : 'inactive'}.`);
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDownloadBackup = async () => {
    try {
      await apiDownload('/backup/export', 'prashant-rose-backup.json');
      showToast('Database backup downloaded.');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (!settings) {
    return <div className="p-8 text-sm text-zinc-500">Loading settings...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 tracking-tight">
            Settings, Products & Backup
          </h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            Configure invoice branding, rose product varieties, security audit logs, and database backups.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadBackup}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg border border-[#F0E2E5] bg-white px-4 py-2.5 sm:py-2 text-sm font-semibold text-zinc-800 hover:bg-rosebrand-50"
        >
          <Database className="h-4 w-4 text-rosebrand-700" />
          <span>Download Database Backup</span>
        </button>
      </div>

      {/* Business Settings */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-xl border border-[#F0E2E5] bg-white p-4 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
          <h2 className="text-base font-bold text-zinc-900">Business & Invoice Settings</h2>
          <span className="text-xs font-medium text-zinc-500">
            Currency: {settings.currencyCode} ({settings.currencySymbol})
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">
              Business Name *
            </label>
            <input
              type="text"
              required
              value={settings.businessName}
              onChange={(e) => setSettings({ ...settings, businessName: e.target.value })}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Owner Name *</label>
            <input
              type="text"
              required
              value={settings.ownerName}
              onChange={(e) => setSettings({ ...settings, ownerName: e.target.value })}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">
              Authorized Login Mobile (Locked)
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
              <input
                type="text"
                disabled
                value={settings.authorizedLoginMobile}
                className="w-full rounded-lg border border-zinc-200 bg-zinc-50 pl-8 pr-3 py-2 text-sm text-zinc-500 tabular-nums"
              />
            </div>
            <p className="mt-1 text-[11px] text-zinc-400">
              Configured via backend environment security only.
            </p>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">
              Invoice Contact Number
            </label>
            <input
              type="text"
              value={settings.contactNumber || ''}
              onChange={(e) => setSettings({ ...settings, contactNumber: e.target.value })}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Contact Email</label>
            <input
              type="email"
              value={settings.contactEmail || ''}
              onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Invoice Prefix *
              </label>
              <input
                type="text"
                required
                maxLength={20}
                value={settings.invoicePrefix}
                onChange={(e) =>
                  setSettings({ ...settings, invoicePrefix: e.target.value.toUpperCase() })
                }
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Default Unit
              </label>
              <select
                value={settings.defaultUnit}
                onChange={(e) => setSettings({ ...settings, defaultUnit: e.target.value })}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              >
                <option value="BUNDLES">Bundles</option>
                <option value="FLOWERS">Flowers</option>
              </select>
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-zinc-700 mb-1">
              Business Address (Shown on Invoices)
            </label>
            <textarea
              rows={2}
              value={settings.businessAddress || ''}
              onChange={(e) => setSettings({ ...settings, businessAddress: e.target.value })}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">
              Business Logo (Invoice Header)
            </label>
            <div className="flex flex-wrap items-center gap-3">
              {settings.logoDataUrl && (
                <img
                  src={settings.logoDataUrl}
                  alt="Logo Preview"
                  className="h-12 w-12 rounded-lg border border-zinc-200 object-contain"
                />
              )}
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50">
                <Upload className="h-3.5 w-3.5" />
                <span>Upload Image</span>
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
              </label>
              {settings.logoDataUrl && (
                <button
                  type="button"
                  onClick={() => setSettings({ ...settings, logoDataUrl: '' })}
                  className="text-xs text-rosebrand-700 hover:underline"
                >
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-2 rounded-lg bg-rosebrand-700 px-5 py-2 text-sm font-semibold text-white hover:bg-rosebrand-800 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Saving...' : 'Save Business Settings'}</span>
          </button>
        </div>
      </form>

      {/* Rose Product Varieties */}
      <div className="rounded-xl border border-[#F0E2E5] bg-white p-4 sm:p-6 space-y-4">
        <h2 className="text-base font-bold text-zinc-900">Rose Product Varieties</h2>
        <form onSubmit={handleAddProduct} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Product Name *</label>
            <input
              type="text"
              required
              value={newProduct.name}
              onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
              placeholder="e.g., Taj Mahal Red Rose"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 sm:contents gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Default Unit</label>
              <select
                value={newProduct.defaultUnit}
                onChange={(e) => setNewProduct({ ...newProduct, defaultUnit: e.target.value })}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              >
                <option value="BUNDLES">Bundles</option>
                <option value="FLOWERS">Flowers</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Default Rate (₹)</label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                required
                value={newProduct.defaultRate}
                onChange={(e) => setNewProduct({ ...newProduct, defaultRate: e.target.value })}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm tabular-nums"
              />
            </div>
          </div>
          <button
            type="submit"
            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800"
          >
            <Plus className="h-4 w-4" />
            <span>Add Product</span>
          </button>
        </form>

        <div className="overflow-x-auto border-t border-zinc-100 pt-3">
          <table className="w-full text-sm min-w-[460px]">
            <thead>
              <tr className="border-b border-zinc-200 text-left text-xs font-medium text-zinc-500">
                <th className="py-2.5 px-3">Variety Name</th>
                <th className="py-2.5 px-3">Default Unit</th>
                <th className="py-2.5 px-3 text-right">Default Rate</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 px-3 font-medium text-zinc-900">{p.name}</td>
                  <td className="py-2.5 px-3 text-zinc-600">{p.defaultUnit}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{formatINR(p.defaultRate)}</td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        p.active ? 'bg-emerald-50 text-emerald-700' : 'bg-zinc-100 text-zinc-600'
                      }`}
                    >
                      {p.active ? 'ACTIVE' : 'INACTIVE'}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleToggleProduct(p)}
                      className="text-xs font-semibold text-rosebrand-700 hover:underline"
                    >
                      {p.active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Logs */}
      <div className="rounded-xl border border-[#F0E2E5] bg-white overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-[#F0E2E5]">
          <h2 className="text-base font-bold text-zinc-900">Security & Activity Audit Log</h2>
          <p className="text-xs text-zinc-500">Recent authentication and business modification history</p>
        </div>
        <div className="overflow-x-auto max-h-80">
          <table className="w-full text-xs min-w-[460px]">
            <thead>
              <tr className="border-b border-zinc-200 text-left font-medium text-zinc-500">
                <th className="py-2.5 px-4 sm:px-5">Timestamp</th>
                <th className="py-2.5 px-4">Action</th>
                <th className="py-2.5 px-4">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 px-4 sm:px-5 text-zinc-500 whitespace-nowrap tabular-nums">
                    {new Date(log.createdAt).toLocaleString('en-IN')}
                  </td>
                  <td className="py-2.5 px-4">
                    <span className="rounded bg-zinc-100 px-2 py-0.5 font-semibold text-zinc-700">
                      {log.action}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-zinc-700">{log.summary}</td>
                </tr>
              ))}
              {auditLogs.length === 0 && (
                <tr>
                  <td colSpan={3} className="p-6 text-center text-zinc-400">
                    No audit activity recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
