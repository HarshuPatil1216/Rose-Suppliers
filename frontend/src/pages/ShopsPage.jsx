import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Store, Pencil, Power, Eye, X } from 'lucide-react';
import { apiGet, apiPatch, apiPost, apiPut } from '../lib/api';
import { formatDate, formatINR, formatQty, todayISO } from '../lib/format';
import { useToast } from '../context/ToastContext';
import ConfirmDialog from '../components/ConfirmDialog';

const EMPTY_FORM = {
  shopName: '',
  ownerName: '',
  mobileNumber: '',
  address: '',
  registrationDate: todayISO(),
  notes: '',
};

export default function ShopsPage() {
  const { showToast } = useToast();
  const [shops, setShops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingShop, setEditingShop] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null);

  const loadShops = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      const data = await apiGet(`/shops?${params.toString()}`);
      setShops(data);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, showToast]);

  useEffect(() => {
    loadShops();
  }, [loadShops]);

  const openCreate = () => {
    setEditingShop(null);
    setForm({ ...EMPTY_FORM, registrationDate: todayISO() });
    setModalOpen(true);
  };

  const openEdit = (shop) => {
    setEditingShop(shop);
    setForm({
      shopName: shop.shopName,
      ownerName: shop.ownerName,
      mobileNumber: shop.mobileNumber,
      address: shop.address || '',
      registrationDate: shop.registrationDate || todayISO(),
      notes: shop.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingShop) {
        await apiPut(`/shops/${editingShop.id}`, form);
        showToast(`Updated shop details for ${form.shopName}`);
      } else {
        await apiPost('/shops', form);
        showToast(`Added new shop: ${form.shopName}`);
      }
      setModalOpen(false);
      loadShops();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!confirmTarget) return;
    const nextStatus = confirmTarget.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await apiPatch(`/shops/${confirmTarget.id}/status`, { status: nextStatus });
      showToast(
        `${confirmTarget.shopName} has been ${nextStatus === 'ACTIVE' ? 'reactivated' : 'deactivated'}.`
      );
      setConfirmTarget(null);
      loadShops();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 tracking-tight">Shop Management</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            Manage customer florist shops, custom rates, sales totals, and outstanding balances.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-rosebrand-700 px-4 py-2.5 sm:py-2 text-sm font-semibold text-white hover:bg-rosebrand-800"
        >
          <Plus className="h-4 w-4" />
          <span>Add New Shop</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 rounded-xl border border-[#F0E2E5] bg-white p-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by shop name, owner name, mobile, or address..."
            className="w-full rounded-lg border border-zinc-200 pl-9 pr-3 py-2 text-sm focus:border-rosebrand-600 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-zinc-200 px-3 py-2 text-sm text-zinc-700 focus:border-rosebrand-600 focus:outline-none"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active Shops</option>
          <option value="INACTIVE">Inactive Shops</option>
        </select>
      </div>

      {/* List / Table */}
      <div className="rounded-xl border border-[#F0E2E5] bg-white overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-zinc-500">Loading shops...</div>
        ) : shops.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Store className="h-8 w-8 mx-auto text-rosebrand-300" />
            <div className="text-sm font-medium text-zinc-700">No shops found</div>
            <p className="text-xs text-zinc-500">
              Click "Add New Shop" to register your first customer shop.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-zinc-100">
              {shops.map((shop) => (
                <div key={shop.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        to={`/shops/${shop.id}`}
                        className="text-base font-semibold text-zinc-900 hover:text-rosebrand-700 block truncate"
                      >
                        {shop.shopName}
                      </Link>
                      <div className="text-xs text-zinc-600 mt-0.5">
                        {shop.ownerName} • <span className="tabular-nums">{shop.mobileNumber}</span>
                      </div>
                      {shop.address && (
                        <div className="text-xs text-zinc-400 mt-0.5 truncate">{shop.address}</div>
                      )}
                    </div>
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold shrink-0 ${
                        shop.status === 'ACTIVE'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-zinc-100 text-zinc-600'
                      }`}
                    >
                      {shop.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <div className="text-zinc-400">Sales</div>
                      <div className="font-semibold tabular-nums">{formatINR(shop.totalSales)}</div>
                    </div>
                    <div>
                      <div className="text-zinc-400">Paid</div>
                      <div className="font-semibold text-emerald-700 tabular-nums">
                        {formatINR(shop.totalPaid)}
                      </div>
                    </div>
                    <div>
                      <div className="text-zinc-400">Due</div>
                      <div className="font-bold text-rosebrand-800 tabular-nums">
                        {formatINR(shop.outstandingBalance)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <Link
                      to={`/shops/${shop.id}`}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 py-2 text-xs font-semibold text-rosebrand-800 hover:bg-rosebrand-50"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Profile & Ledger</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => openEdit(shop)}
                      className="rounded-lg border border-zinc-200 px-3 py-2 text-zinc-700 hover:bg-zinc-100"
                      aria-label={`Edit ${shop.shopName}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmTarget(shop)}
                      className={`rounded-lg border px-3 py-2 ${
                        shop.status === 'ACTIVE'
                          ? 'border-zinc-200 text-amber-700 hover:bg-amber-50'
                          : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                      }`}
                      aria-label={shop.status === 'ACTIVE' ? 'Deactivate Shop' : 'Reactivate Shop'}
                    >
                      <Power className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 text-left text-xs font-medium text-zinc-500">
                    <th className="py-3 px-5">Shop Name</th>
                    <th className="py-3 px-4">Owner & Mobile</th>
                    <th className="py-3 px-4">Registered</th>
                    <th className="py-3 px-4 text-right">Roses Purchased</th>
                    <th className="py-3 px-4 text-right">Total Sales</th>
                    <th className="py-3 px-4 text-right">Total Paid</th>
                    <th className="py-3 px-4 text-right">Outstanding</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {shops.map((shop) => (
                    <tr key={shop.id} className="hover:bg-rosebrand-50/25">
                      <td className="py-3 px-5">
                        <Link
                          to={`/shops/${shop.id}`}
                          className="font-semibold text-zinc-900 hover:text-rosebrand-700"
                        >
                          {shop.shopName}
                        </Link>
                        {shop.address && (
                          <div className="text-xs text-zinc-400 truncate max-w-[200px]">
                            {shop.address}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-zinc-800">{shop.ownerName}</div>
                        <div className="text-xs text-zinc-500 tabular-nums">{shop.mobileNumber}</div>
                      </td>
                      <td className="py-3 px-4 text-zinc-600">{formatDate(shop.registrationDate)}</td>
                      <td className="py-3 px-4 text-right text-xs text-zinc-600 tabular-nums">
                        <div>{formatQty(shop.totalRosesBundles)} Bundles</div>
                        <div>{formatQty(shop.totalRosesFlowers)} Flowers</div>
                      </td>
                      <td className="py-3 px-4 text-right font-medium tabular-nums">
                        {formatINR(shop.totalSales)}
                      </td>
                      <td className="py-3 px-4 text-right text-emerald-700 tabular-nums">
                        {formatINR(shop.totalPaid)}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-rosebrand-800 tabular-nums">
                        {formatINR(shop.outstandingBalance)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
                            shop.status === 'ACTIVE'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-zinc-100 text-zinc-600'
                          }`}
                        >
                          {shop.status}
                        </span>
                      </td>
                      <td className="py-3 px-5">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            to={`/shops/${shop.id}`}
                            className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:bg-rosebrand-50 hover:text-rosebrand-700"
                            title="View Shop Profile & Ledger"
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => openEdit(shop)}
                            className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-100"
                            title="Edit Shop"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmTarget(shop)}
                            className={`rounded-lg border p-1.5 ${
                              shop.status === 'ACTIVE'
                                ? 'border-zinc-200 text-amber-700 hover:bg-amber-50'
                                : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                            }`}
                            title={shop.status === 'ACTIVE' ? 'Deactivate Shop' : 'Reactivate Shop'}
                          >
                            <Power className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-zinc-950/40 p-3 sm:p-4 overflow-y-auto overscroll-contain">
          <div className="w-full max-w-lg rounded-xl border border-[#F0E2E5] bg-white p-5 sm:p-6 my-4 sm:my-auto max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <h2 className="text-lg font-bold text-zinc-900">
                {editingShop ? 'Edit Shop Details' : 'Add New Shop'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:text-zinc-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Shop Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.shopName}
                    onChange={(e) => setForm({ ...form, shopName: e.target.value })}
                    placeholder="e.g., Ambika Florist"
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-rosebrand-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Shop Owner Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.ownerName}
                    onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                    placeholder="Owner full name"
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-rosebrand-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    required
                    value={form.mobileNumber}
                    onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })}
                    placeholder="+91 98XXXXXXXX"
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-rosebrand-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Registration Date
                  </label>
                  <input
                    type="date"
                    value={form.registrationDate}
                    onChange={(e) => setForm({ ...form, registrationDate: e.target.value })}
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-rosebrand-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Address
                  </label>
                  <input
                    type="text"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="Market / Street / City"
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-rosebrand-600 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Notes
                  </label>
                  <textarea
                    rows={2}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Delivery timing or pricing notes..."
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-rosebrand-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-zinc-200 px-4 py-2.5 sm:py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-rosebrand-700 px-4 py-2.5 sm:py-2 text-sm font-semibold text-white hover:bg-rosebrand-800 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingShop ? 'Save Changes' : 'Create Shop'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title={
          confirmTarget?.status === 'ACTIVE' ? 'Deactivate Shop?' : 'Reactivate Shop?'
        }
        message={
          confirmTarget?.status === 'ACTIVE'
            ? `Deactivating "${confirmTarget?.shopName}" preserves all historical sales, invoices, and ledger entries while preventing new sales entries.`
            : `Reactivate "${confirmTarget?.shopName}" so new daily sales can be recorded for this shop?`
        }
        confirmLabel={confirmTarget?.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}
        danger={confirmTarget?.status === 'ACTIVE'}
        onConfirm={handleToggleStatus}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}
