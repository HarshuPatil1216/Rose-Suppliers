import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, Sprout, Info } from 'lucide-react';
import { apiDelete, apiGet, apiPost } from '../lib/api';
import { formatDate, formatINR, formatQty, labelize, todayISO } from '../lib/format';
import { useToast } from '../context/ToastContext';
import ConfirmDialog from '../components/ConfirmDialog';

const CATEGORIES = [
  'FUNGICIDE',
  'INSECTICIDE',
  'FERTILIZER',
  'PESTICIDE',
  'GROWTH_PROMOTER',
  'OTHER',
];

const UNITS = ['KG', 'GRAM', 'LITRE', 'ML', 'PACKET', 'BOTTLE'];

export default function MedicinesPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState('CATALOG'); // CATALOG | PURCHASES | USAGE
  const [catalog, setCatalog] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [usageList, setUsageList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const [catForm, setCatForm] = useState({
    name: '',
    category: 'FUNGICIDE',
    unit: 'KG',
    notes: '',
  });
  const [purchaseForm, setPurchaseForm] = useState({
    medicineId: '',
    purchaseDate: todayISO(),
    quantity: '',
    rate: '',
    supplierName: '',
    paymentMethod: 'CASH',
    notes: '',
  });
  const [usageForm, setUsageForm] = useState({
    medicineId: '',
    usageDate: todayISO(),
    usedQuantity: '',
    notes: '',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [c, p, u] = await Promise.all([
        apiGet('/medicines'),
        apiGet('/medicines/purchases'),
        apiGet('/medicines/usage'),
      ]);
      setCatalog(c);
      setPurchases(p);
      setUsageList(u);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateMedicine = async (e) => {
    e.preventDefault();
    try {
      await apiPost('/medicines', catForm);
      showToast(`Added ${catForm.name} to farm inventory.`);
      setCatForm({ name: '', category: 'FUNGICIDE', unit: 'KG', notes: '' });
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleRecordPurchase = async (e) => {
    e.preventDefault();
    try {
      const med = catalog.find((m) => String(m.id) === String(purchaseForm.medicineId));
      await apiPost('/medicines/purchases', {
        ...purchaseForm,
        medicineId: Number(purchaseForm.medicineId),
        quantity: Number(purchaseForm.quantity),
        rate: Number(purchaseForm.rate),
        unit: med?.unit || 'KG',
      });
      showToast('Purchase recorded and stock updated.');
      setPurchaseForm({
        medicineId: '',
        purchaseDate: todayISO(),
        quantity: '',
        rate: '',
        supplierName: '',
        paymentMethod: 'CASH',
        notes: '',
      });
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleRecordUsage = async (e) => {
    e.preventDefault();
    try {
      const med = catalog.find((m) => String(m.id) === String(usageForm.medicineId));
      await apiPost('/medicines/usage', {
        ...usageForm,
        medicineId: Number(usageForm.medicineId),
        usedQuantity: Number(usageForm.usedQuantity),
        unit: med?.unit || 'KG',
      });
      showToast('Farm usage recorded and stock reduced.');
      setUsageForm({
        medicineId: '',
        usageDate: todayISO(),
        usedQuantity: '',
        notes: '',
      });
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    try {
      const path =
        confirmDelete.kind === 'PURCHASE'
          ? `/medicines/purchases/${confirmDelete.id}`
          : `/medicines/usage/${confirmDelete.id}`;
      await apiDelete(path);
      showToast('Entry removed and stock adjusted.');
      setConfirmDelete(null);
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const purchaseTotal =
    (Number(purchaseForm.quantity) || 0) * (Number(purchaseForm.rate) || 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 tracking-tight">
          Medicine & Fertilizer Management
        </h1>
        <p className="text-sm text-zinc-500 mt-0.5">
          Track rose farm medicines, fertilizers, purchases, stock levels, and application history separately.
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-[#F0E2E5] bg-rosebrand-50/50 px-4 py-3 text-xs text-rosebrand-900">
        <Info className="h-4 w-4 text-rosebrand-700 shrink-0 mt-0.5" />
        <span>
          Purchases recorded here automatically count under <strong>Farm Expenses</strong> in Profit & Loss and Reports. Do not re-enter these purchases in General Expenses to avoid duplicate expense counting.
        </span>
      </div>

      <div className="flex border-b border-[#F0E2E5] gap-5 sm:gap-6 overflow-x-auto">
        {[
          { key: 'CATALOG', label: `Inventory Catalog (${catalog.length})` },
          { key: 'PURCHASES', label: `Purchases (${purchases.length})` },
          { key: 'USAGE', label: `Farm Usage (${usageList.length})` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`pb-3 text-sm font-semibold border-b-2 whitespace-nowrap transition-colors ${
              tab === t.key
                ? 'border-rosebrand-700 text-rosebrand-800'
                : 'border-transparent text-zinc-500 hover:text-zinc-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'CATALOG' && (
        <div className="space-y-5">
          <form
            onSubmit={handleCreateMedicine}
            className="rounded-xl border border-[#F0E2E5] bg-white p-4 sm:p-5 space-y-4"
          >
            <h2 className="text-sm font-bold text-zinc-900">Add New Medicine / Fertilizer Item</h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Item Name *</label>
                <input
                  type="text"
                  required
                  value={catForm.name}
                  onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                  placeholder="e.g., Bavistin / NPK 19:19:19"
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Category *</label>
                <select
                  value={catForm.category}
                  onChange={(e) => setCatForm({ ...catForm, category: e.target.value })}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {labelize(c)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Unit *</label>
                <select
                  value={catForm.unit}
                  onChange={(e) => setCatForm({ ...catForm, unit: e.target.value })}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                >
                  {UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-rosebrand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rosebrand-800"
              >
                <Plus className="h-4 w-4" />
                <span>Add Item</span>
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-[#F0E2E5] bg-white overflow-hidden">
            {loading ? (
              <div className="p-8 text-center text-sm text-zinc-500">Loading catalog...</div>
            ) : catalog.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <Sprout className="h-8 w-8 mx-auto text-rosebrand-300" />
                <div className="text-sm font-medium text-zinc-700">No items in catalog yet</div>
              </div>
            ) : (
              <>
                <div className="md:hidden divide-y divide-zinc-100">
                  {catalog.map((m) => (
                    <div key={m.id} className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold text-zinc-900 truncate">{m.name}</div>
                        <span className="mt-1 inline-block rounded bg-rosebrand-50 px-2 py-0.5 text-xs font-medium text-rosebrand-800">
                          {labelize(m.category)}
                        </span>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs text-zinc-400">Stock</div>
                        <div className="font-bold text-zinc-900 tabular-nums">
                          {formatQty(m.currentStock)} {m.unit}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-zinc-200 text-left text-xs font-medium text-zinc-500">
                        <th className="py-3 px-5">Name</th>
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4">Unit</th>
                        <th className="py-3 px-5 text-right">Current Stock</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {catalog.map((m) => (
                        <tr key={m.id}>
                          <td className="py-3 px-5 font-semibold text-zinc-900">{m.name}</td>
                          <td className="py-3 px-4">
                            <span className="rounded bg-rosebrand-50 px-2 py-0.5 text-xs font-medium text-rosebrand-800">
                              {labelize(m.category)}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-zinc-600">{m.unit}</td>
                          <td className="py-3 px-5 text-right font-bold tabular-nums">
                            {formatQty(m.currentStock)} {m.unit}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {tab === 'PURCHASES' && (
        <div className="space-y-5">
          <form
            onSubmit={handleRecordPurchase}
            className="rounded-xl border border-[#F0E2E5] bg-white p-4 sm:p-5 space-y-4"
          >
            <h2 className="text-sm font-bold text-zinc-900">Record Medicine / Fertilizer Purchase</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-zinc-700 mb-1">Item *</label>
                <select
                  required
                  value={purchaseForm.medicineId}
                  onChange={(e) => setPurchaseForm({ ...purchaseForm, medicineId: e.target.value })}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                >
                  <option value="">-- Select Item --</option>
                  {catalog.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.unit})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Purchase Date *
                </label>
                <input
                  type="date"
                  required
                  value={purchaseForm.purchaseDate}
                  onChange={(e) =>
                    setPurchaseForm({ ...purchaseForm, purchaseDate: e.target.value })
                  }
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 sm:contents gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Quantity *</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    required
                    value={purchaseForm.quantity}
                    onChange={(e) => setPurchaseForm({ ...purchaseForm, quantity: e.target.value })}
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Rate (₹) *</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    required
                    value={purchaseForm.rate}
                    onChange={(e) => setPurchaseForm({ ...purchaseForm, rate: e.target.value })}
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500">Total Amount</div>
                <div className="text-base font-bold text-rosebrand-800 tabular-nums py-1.5">
                  {formatINR(purchaseTotal)}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Supplier Name
                </label>
                <input
                  type="text"
                  value={purchaseForm.supplierName}
                  onChange={(e) =>
                    setPurchaseForm({ ...purchaseForm, supplierName: e.target.value })
                  }
                  placeholder="Agro store or supplier"
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Payment Method
                </label>
                <select
                  value={purchaseForm.paymentMethod}
                  onChange={(e) =>
                    setPurchaseForm({ ...purchaseForm, paymentMethod: e.target.value })
                  }
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                >
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-zinc-700 mb-1">Notes</label>
                <input
                  type="text"
                  value={purchaseForm.notes}
                  onChange={(e) => setPurchaseForm({ ...purchaseForm, notes: e.target.value })}
                  placeholder="Batch or invoice notes..."
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="min-h-[42px] rounded-lg bg-rosebrand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rosebrand-800"
              >
                Save Purchase
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-[#F0E2E5] bg-white overflow-hidden">
            {purchases.length === 0 ? (
              <div className="p-8 text-center text-sm text-zinc-400">
                No purchases recorded yet.
              </div>
            ) : (
              <>
                <div className="md:hidden divide-y divide-zinc-100">
                  {purchases.map((p) => (
                    <div key={p.id} className="p-4 flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-semibold text-zinc-900 truncate">{p.medicineName}</div>
                        <div className="text-xs text-zinc-500">
                          {formatDate(p.purchaseDate)}
                          {p.supplierName ? ` • ${p.supplierName}` : ''}
                        </div>
                        <div className="text-xs text-zinc-600 tabular-nums">
                          {formatQty(p.quantity)} {p.unit} × {formatINR(p.rate)} ={' '}
                          <strong className="text-rosebrand-800">{formatINR(p.totalAmount)}</strong>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete({ kind: 'PURCHASE', id: p.id })}
                        className="rounded-lg p-2 text-zinc-400 hover:bg-red-50 hover:text-red-600 shrink-0"
                        aria-label="Delete purchase"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-zinc-200 text-left text-xs font-medium text-zinc-500">
                        <th className="py-3 px-5">Date</th>
                        <th className="py-3 px-4">Item</th>
                        <th className="py-3 px-4">Supplier</th>
                        <th className="py-3 px-4 text-right">Qty</th>
                        <th className="py-3 px-4 text-right">Rate</th>
                        <th className="py-3 px-4 text-right">Total</th>
                        <th className="py-3 px-5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {purchases.map((p) => (
                        <tr key={p.id}>
                          <td className="py-3 px-5 text-zinc-700">{formatDate(p.purchaseDate)}</td>
                          <td className="py-3 px-4 font-semibold text-zinc-900">{p.medicineName}</td>
                          <td className="py-3 px-4 text-zinc-600">{p.supplierName || '—'}</td>
                          <td className="py-3 px-4 text-right tabular-nums">
                            {formatQty(p.quantity)} {p.unit}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums">{formatINR(p.rate)}</td>
                          <td className="py-3 px-4 text-right font-bold text-rosebrand-800 tabular-nums">
                            {formatINR(p.totalAmount)}
                          </td>
                          <td className="py-3 px-5 text-right">
                            <button
                              type="button"
                              onClick={() => setConfirmDelete({ kind: 'PURCHASE', id: p.id })}
                              className="rounded p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {tab === 'USAGE' && (
        <div className="space-y-5">
          <form
            onSubmit={handleRecordUsage}
            className="rounded-xl border border-[#F0E2E5] bg-white p-4 sm:p-5 space-y-4"
          >
            <h2 className="text-sm font-bold text-zinc-900">Record Farm Application / Usage</h2>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-zinc-700 mb-1">Item *</label>
                <select
                  required
                  value={usageForm.medicineId}
                  onChange={(e) => setUsageForm({ ...usageForm, medicineId: e.target.value })}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                >
                  <option value="">-- Select Item --</option>
                  {catalog.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} (Stock: {formatQty(m.currentStock)} {m.unit})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Usage Date *</label>
                <input
                  type="date"
                  required
                  value={usageForm.usageDate}
                  onChange={(e) => setUsageForm({ ...usageForm, usageDate: e.target.value })}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Used Quantity *
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  required
                  value={usageForm.usedQuantity}
                  onChange={(e) => setUsageForm({ ...usageForm, usedQuantity: e.target.value })}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <button
                type="submit"
                className="min-h-[42px] rounded-lg bg-rosebrand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rosebrand-800"
              >
                Save Usage
              </button>
              <div className="sm:col-span-5">
                <label className="block text-xs font-medium text-zinc-700 mb-1">Notes</label>
                <input
                  type="text"
                  value={usageForm.notes}
                  onChange={(e) => setUsageForm({ ...usageForm, notes: e.target.value })}
                  placeholder="Polyhouse block, spray schedule, or remarks..."
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </form>

          <div className="rounded-xl border border-[#F0E2E5] bg-white overflow-hidden">
            {usageList.length === 0 ? (
              <div className="p-8 text-center text-sm text-zinc-400">
                No usage records yet.
              </div>
            ) : (
              <>
                <div className="md:hidden divide-y divide-zinc-100">
                  {usageList.map((u) => (
                    <div key={u.id} className="p-4 flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-semibold text-zinc-900 truncate">{u.medicineName}</div>
                        <div className="text-xs text-zinc-500">
                          {formatDate(u.usageDate)} • {labelize(u.category)}
                        </div>
                        <div className="text-xs font-semibold text-zinc-800 tabular-nums">
                          Used: {formatQty(u.usedQuantity)} {u.unit}
                        </div>
                        {u.notes && <div className="text-xs text-zinc-400">{u.notes}</div>}
                      </div>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete({ kind: 'USAGE', id: u.id })}
                        className="rounded-lg p-2 text-zinc-400 hover:bg-red-50 hover:text-red-600 shrink-0"
                        aria-label="Delete usage entry"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-zinc-200 text-left text-xs font-medium text-zinc-500">
                        <th className="py-3 px-5">Usage Date</th>
                        <th className="py-3 px-4">Item</th>
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4 text-right">Used Quantity</th>
                        <th className="py-3 px-4">Notes</th>
                        <th className="py-3 px-5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {usageList.map((u) => (
                        <tr key={u.id}>
                          <td className="py-3 px-5 text-zinc-700">{formatDate(u.usageDate)}</td>
                          <td className="py-3 px-4 font-semibold text-zinc-900">{u.medicineName}</td>
                          <td className="py-3 px-4 text-zinc-600">{labelize(u.category)}</td>
                          <td className="py-3 px-4 text-right font-semibold tabular-nums">
                            {formatQty(u.usedQuantity)} {u.unit}
                          </td>
                          <td className="py-3 px-4 text-xs text-zinc-500">{u.notes || '—'}</td>
                          <td className="py-3 px-5 text-right">
                            <button
                              type="button"
                              onClick={() => setConfirmDelete({ kind: 'USAGE', id: u.id })}
                              className="rounded p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Inventory Entry?"
        message="Deleting this entry will reverse its stock change in the medicine/fertilizer catalog."
        confirmLabel="Delete Entry"
        danger
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
