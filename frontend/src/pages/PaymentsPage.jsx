import { useCallback, useEffect, useState } from 'react';
import { CreditCard, Plus } from 'lucide-react';
import { apiGet, apiPost } from '../lib/api';
import { currentTimeHHMM, formatDate, formatINR, formatTime, labelize, todayISO } from '../lib/format';
import { useToast } from '../context/ToastContext';

export default function PaymentsPage() {
  const { showToast } = useToast();
  const [payments, setPayments] = useState([]);
  const [shops, setShops] = useState([]);
  const [shopInvoices, setShopInvoices] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filterShop, setFilterShop] = useState('');
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');

  const [form, setForm] = useState({
    shopId: '',
    invoiceId: '',
    paymentDate: todayISO(),
    paymentTime: currentTimeHHMM(),
    amount: '',
    paymentMethod: 'UPI',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      const [shopList, payList] = await Promise.all([
        apiGet('/shops'),
        apiGet(
          `/payments?${new URLSearchParams({
            ...(filterShop ? { shopId: filterShop } : {}),
            ...(filterFrom ? { fromDate: filterFrom } : {}),
            ...(filterTo ? { toDate: filterTo } : {}),
          }).toString()}`
        ),
      ]);
      setShops(shopList);
      setPayments(payList);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [filterShop, filterFrom, filterTo, showToast]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  useEffect(() => {
    if (!form.shopId) {
      setShopInvoices([]);
      return;
    }
    apiGet(`/invoices?shopId=${form.shopId}`)
      .then((list) => setShopInvoices(list.filter((i) => i.paymentStatus !== 'PAID')))
      .catch(() => {});
  }, [form.shopId]);

  const selectedShop = shops.find((s) => String(s.id) === String(form.shopId));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        shopId: Number(form.shopId),
        invoiceId: form.invoiceId ? Number(form.invoiceId) : null,
        paymentDate: form.paymentDate,
        paymentTime: form.paymentTime.length === 5 ? `${form.paymentTime}:00` : form.paymentTime,
        amount: Number(form.amount),
        paymentMethod: form.paymentMethod,
        notes: form.notes,
      };
      const res = await apiPost('/payments', payload);
      showToast(`Recorded payment ${res.paymentReference} (${formatINR(res.amount)})`);
      setForm({
        shopId: form.shopId,
        invoiceId: '',
        paymentDate: todayISO(),
        paymentTime: currentTimeHHMM(),
        amount: '',
        paymentMethod: 'UPI',
        notes: '',
      });
      loadPayments();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 tracking-tight">Payment Management</h1>
        <p className="text-sm text-zinc-500 mt-0.5">
          Record collections from shops against pending invoices or overall ledger balances.
        </p>
      </div>

      {/* Record Payment Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-[#F0E2E5] bg-white p-4 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
          <div className="flex items-center gap-2 text-base font-bold text-zinc-900">
            <CreditCard className="h-4 w-4 text-rosebrand-700" />
            <span>Record Shop Payment</span>
          </div>
          {selectedShop && (
            <div className="text-sm">
              <span className="text-zinc-500">Current Shop Due: </span>
              <strong className="text-rosebrand-800 tabular-nums">
                {formatINR(selectedShop.outstandingBalance)}
              </strong>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Shop *</label>
            <select
              required
              value={form.shopId}
              onChange={(e) => setForm({ ...form, shopId: e.target.value, invoiceId: '' })}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            >
              <option value="">-- Select Shop --</option>
              {shops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shopName} (Due: {formatINR(s.outstandingBalance)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">
              Apply to Invoice (Optional)
            </label>
            <select
              value={form.invoiceId}
              onChange={(e) => {
                const invId = e.target.value;
                const inv = shopInvoices.find((i) => String(i.id) === invId);
                setForm({
                  ...form,
                  invoiceId: invId,
                  amount: inv ? String(inv.remainingBalance) : form.amount,
                });
              }}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            >
              <option value="">Auto-allocate to oldest unpaid bills</option>
              {shopInvoices.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.invoiceNumber} (Due: {formatINR(inv.remainingBalance)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">
              Amount Received (₹) *
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              required
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              placeholder="0.00"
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

          <div className="grid grid-cols-2 sm:contents gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Payment Date *</label>
              <input
                type="date"
                required
                value={form.paymentDate}
                onChange={(e) => setForm({ ...form, paymentDate: e.target.value })}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Payment Time *</label>
              <input
                type="time"
                required
                value={form.paymentTime}
                onChange={(e) => setForm({ ...form, paymentTime: e.target.value })}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="sm:col-span-2 lg:col-span-3 flex flex-col sm:flex-row gap-3 sm:items-end">
            <div className="flex-1 w-full">
              <label className="block text-xs font-medium text-zinc-700 mb-1">Notes</label>
              <input
                type="text"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="UPI transaction ID, bank reference, or remarks..."
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-2 rounded-lg bg-rosebrand-700 px-5 py-2 text-sm font-semibold text-white hover:bg-rosebrand-800 disabled:opacity-60 shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>{submitting ? 'Saving...' : 'Save Payment'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Payment History */}
      <div className="rounded-xl border border-[#F0E2E5] bg-white overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-4 sm:px-5 py-4 border-b border-[#F0E2E5]">
          <h2 className="text-base font-semibold text-zinc-900">Payment Collection History</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 md:flex gap-2">
            <select
              value={filterShop}
              onChange={(e) => setFilterShop(e.target.value)}
              className="rounded-lg border border-zinc-200 px-3 py-2 md:py-1.5 text-xs"
            >
              <option value="">All Shops</option>
              {shops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shopName}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={filterFrom}
              onChange={(e) => setFilterFrom(e.target.value)}
              className="rounded-lg border border-zinc-200 px-2.5 py-2 md:py-1.5 text-xs"
            />
            <input
              type="date"
              value={filterTo}
              onChange={(e) => setFilterTo(e.target.value)}
              className="rounded-lg border border-zinc-200 px-2.5 py-2 md:py-1.5 text-xs"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-zinc-500">Loading payments...</div>
        ) : payments.length === 0 ? (
          <div className="p-8 text-center text-sm text-zinc-500">No payments recorded yet.</div>
        ) : (
          <>
            <div className="md:hidden divide-y divide-zinc-100">
              {payments.map((p) => (
                <div key={p.id} className="p-4 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-zinc-900 truncate">{p.shopName}</div>
                      <div className="text-xs text-zinc-500 tabular-nums">{p.paymentReference}</div>
                    </div>
                    <div className="text-base font-bold text-emerald-700 tabular-nums shrink-0">
                      {formatINR(p.amount)}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                    <span>
                      {formatDate(p.paymentDate)} • {formatTime(p.paymentTime)}
                    </span>
                    <span className="rounded bg-zinc-100 px-2 py-0.5 font-medium text-zinc-700">
                      {labelize(p.paymentMethod)}
                    </span>
                    <span>{p.invoiceNumber || 'Account Payment'}</span>
                  </div>
                  {p.notes && <div className="text-xs text-zinc-400">{p.notes}</div>}
                </div>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 text-left text-xs font-medium text-zinc-500">
                    <th className="py-3 px-5">Date & Time</th>
                    <th className="py-3 px-4">Reference</th>
                    <th className="py-3 px-4">Shop</th>
                    <th className="py-3 px-4">Invoice</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">Notes</th>
                    <th className="py-3 px-5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 px-5">
                        <div>{formatDate(p.paymentDate)}</div>
                        <div className="text-xs text-zinc-400">{formatTime(p.paymentTime)}</div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-zinc-900 tabular-nums">
                        {p.paymentReference}
                      </td>
                      <td className="py-3 px-4 font-medium text-zinc-800">{p.shopName}</td>
                      <td className="py-3 px-4 text-zinc-600 tabular-nums">
                        {p.invoiceNumber || 'Account Payment'}
                      </td>
                      <td className="py-3 px-4">
                        <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700">
                          {labelize(p.paymentMethod)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-zinc-500">{p.notes || '—'}</td>
                      <td className="py-3 px-5 text-right font-bold text-emerald-700 tabular-nums">
                        {formatINR(p.amount)}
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
  );
}
