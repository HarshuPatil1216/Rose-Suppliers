import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { apiDelete, apiGet, apiPost, apiPut } from '../lib/api';
import { formatDate, formatINR, formatLocalISO, labelize, todayISO } from '../lib/format';
import { useToast } from '../context/ToastContext';
import ConfirmDialog from '../components/ConfirmDialog';

const EXPENSE_CATEGORIES = [
  { value: 'LABOUR', label: 'Labour Expenses' },
  { value: 'TRANSPORTATION', label: 'Transportation' },
  { value: 'PACKAGING', label: 'Packaging' },
  { value: 'ELECTRICITY', label: 'Electricity' },
  { value: 'WATER', label: 'Water' },
  { value: 'FARM_MAINTENANCE', label: 'Farm Maintenance' },
  { value: 'FERTILIZERS', label: 'Fertilizers (Direct)' },
  { value: 'MEDICINES', label: 'Medicines (Direct)' },
  { value: 'OTHER', label: 'Other Expenses' },
];

export default function ExpensesPage() {
  const { showToast } = useToast();
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState('MONTHLY'); // DAILY | WEEKLY | MONTHLY | CUSTOM
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [toDate, setToDate] = useState(todayISO());
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    expenseDate: todayISO(),
    category: 'LABOUR',
    description: '',
    amount: '',
    paymentMethod: 'CASH',
    notes: '',
  });
  const [deleteTarget, setDeleteTarget] = useState(null);

  const applyPeriod = (p) => {
    setPeriod(p);
    const now = new Date();
    const today = todayISO();
    if (p === 'DAILY') {
      setFromDate(today);
      setToDate(today);
    } else if (p === 'WEEKLY') {
      const start = new Date(now);
      start.setDate(now.getDate() - 6);
      setFromDate(formatLocalISO(start));
      setToDate(today);
    } else if (p === 'MONTHLY') {
      setFromDate(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`);
      setToDate(today);
    }
  };

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (fromDate) params.set('fromDate', fromDate);
      if (toDate) params.set('toDate', toDate);
      if (categoryFilter !== 'ALL') params.set('category', categoryFilter);
      const data = await apiGet(`/expenses?${params.toString()}`);
      setExpenses(data);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, categoryFilter, showToast]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const totalPeriodExpenses = useMemo(
    () => expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0),
    [expenses]
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...form, amount: Number(form.amount) };
      if (editingId) {
        await apiPut(`/expenses/${editingId}`, payload);
        showToast('Updated expense record.');
        setEditingId(null);
      } else {
        await apiPost('/expenses', payload);
        showToast('Recorded business expense.');
      }
      setForm({
        expenseDate: todayISO(),
        category: 'LABOUR',
        description: '',
        amount: '',
        paymentMethod: 'CASH',
        notes: '',
      });
      loadExpenses();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiDelete(`/expenses/${deleteTarget.id}`);
      showToast('Expense deleted.');
      setDeleteTarget(null);
      loadExpenses();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 tracking-tight">Expense Management</h1>
        <p className="text-sm text-zinc-500 mt-0.5">
          Track labour, transportation, packaging, electricity, water, and farm maintenance expenses.
        </p>
      </div>

      {/* Add / Edit Expense */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-[#F0E2E5] bg-white p-4 sm:p-5 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-zinc-100 pb-2.5">
          <h2 className="text-sm font-bold text-zinc-900">
            {editingId ? 'Edit Expense Entry' : 'Record New Expense'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm({
                  expenseDate: todayISO(),
                  category: 'LABOUR',
                  description: '',
                  amount: '',
                  paymentMethod: 'CASH',
                  notes: '',
                });
              }}
              className="text-xs font-semibold text-rosebrand-700 hover:underline"
            >
              Cancel Edit
            </button>
          )}
        </div>

        {(form.category === 'FERTILIZERS' || form.category === 'MEDICINES') && (
          <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
            Note: Only record direct untracked purchases here. Stocked medicines & fertilizers should be entered in <strong>Medicine & Fertilizer Management</strong> to avoid double-counting.
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Expense Date *</label>
            <input
              type="date"
              required
              value={form.expenseDate}
              onChange={(e) => setForm({ ...form, expenseDate: e.target.value })}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Category *</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-zinc-700 mb-1">Description *</label>
            <input
              type="text"
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="e.g., Harvesting labour wages, tempo freight..."
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 sm:contents gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Amount (₹) *</label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                required
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Payment Method *
              </label>
              <select
                value={form.paymentMethod}
                onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              >
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
          </div>
          <div className="sm:col-span-2 lg:col-span-5">
            <label className="block text-xs font-medium text-zinc-700 mb-1">Notes</label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Optional remarks..."
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-rosebrand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rosebrand-800"
          >
            <Plus className="h-4 w-4" />
            <span>{editingId ? 'Update' : 'Save Expense'}</span>
          </button>
        </div>
      </form>

      {/* Filters & Total */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-xl border border-[#F0E2E5] bg-white p-4">
        <div className="space-y-2.5 lg:space-y-0 lg:flex lg:flex-wrap lg:items-center gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {['DAILY', 'WEEKLY', 'MONTHLY', 'CUSTOM'].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => applyPeriod(p)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  period === p
                    ? 'bg-rosebrand-700 text-white'
                    : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                }`}
              >
                {labelize(p)}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:flex items-center gap-2">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setPeriod('CUSTOM');
                setFromDate(e.target.value);
              }}
              className="w-full min-w-0 rounded-lg border border-zinc-200 px-2.5 py-2 md:py-1.5 text-xs"
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setPeriod('CUSTOM');
                setToDate(e.target.value);
              }}
              className="w-full min-w-0 rounded-lg border border-zinc-200 px-2.5 py-2 md:py-1.5 text-xs"
            />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="col-span-2 sm:col-span-1 rounded-lg border border-zinc-200 px-3 py-2 md:py-1.5 text-xs"
            >
              <option value="ALL">All Categories</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="text-sm shrink-0">
          <span className="text-zinc-500">Period Total: </span>
          <strong className="text-lg text-rosebrand-800 tabular-nums">
            {formatINR(totalPeriodExpenses)}
          </strong>
        </div>
      </div>

      {/* Expense List */}
      <div className="rounded-xl border border-[#F0E2E5] bg-white overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-zinc-500">Loading expenses...</div>
        ) : expenses.length === 0 ? (
          <div className="p-8 text-center text-sm text-zinc-500">
            No expenses found in this date range.
          </div>
        ) : (
          <>
            <div className="md:hidden divide-y divide-zinc-100">
              {expenses.map((ex) => (
                <div key={ex.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-zinc-900">{ex.description}</div>
                      <div className="text-xs text-zinc-500 mt-0.5">
                        {formatDate(ex.expenseDate)} • {labelize(ex.paymentMethod)}
                      </div>
                    </div>
                    <div className="font-bold text-rosebrand-800 tabular-nums shrink-0">
                      {formatINR(ex.amount)}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700">
                      {labelize(ex.category)}
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(ex.id);
                          setForm({
                            expenseDate: ex.expenseDate,
                            category: ex.category,
                            description: ex.description,
                            amount: String(ex.amount),
                            paymentMethod: ex.paymentMethod,
                            notes: ex.notes || '',
                          });
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="rounded-lg border border-zinc-200 p-2 text-zinc-600 hover:bg-zinc-100"
                        aria-label="Edit expense"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(ex)}
                        className="rounded-lg border border-zinc-200 p-2 text-zinc-500 hover:bg-red-50 hover:text-red-600"
                        aria-label="Delete expense"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 text-left text-xs font-medium text-zinc-500">
                    <th className="py-3 px-5">Date</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {expenses.map((ex) => (
                    <tr key={ex.id}>
                      <td className="py-3 px-5 text-zinc-700">{formatDate(ex.expenseDate)}</td>
                      <td className="py-3 px-4">
                        <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700">
                          {labelize(ex.category)}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-medium text-zinc-900">
                        <div>{ex.description}</div>
                        {ex.notes && <div className="text-xs text-zinc-400">{ex.notes}</div>}
                      </td>
                      <td className="py-3 px-4 text-zinc-600">{labelize(ex.paymentMethod)}</td>
                      <td className="py-3 px-4 text-right font-bold text-rosebrand-800 tabular-nums">
                        {formatINR(ex.amount)}
                      </td>
                      <td className="py-3 px-5">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(ex.id);
                              setForm({
                                expenseDate: ex.expenseDate,
                                category: ex.category,
                                description: ex.description,
                                amount: String(ex.amount),
                                paymentMethod: ex.paymentMethod,
                                notes: ex.notes || '',
                              });
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="rounded p-1.5 text-zinc-500 hover:bg-zinc-100"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(ex)}
                            className="rounded p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Expense Entry?"
        message={`Remove "${deleteTarget?.description}" (${formatINR(deleteTarget?.amount)}) from expense records?`}
        confirmLabel="Delete"
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
