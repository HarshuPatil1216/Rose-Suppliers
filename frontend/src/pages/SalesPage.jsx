import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Pencil, FileText, Download, Check } from 'lucide-react';
import { apiDownload, apiGet, apiPost, apiPut } from '../lib/api';
import {
  currentTimeHHMM,
  formatDate,
  formatINR,
  formatTime,
  generateIdempotencyKey,
  todayISO,
} from '../lib/format';
import { useToast } from '../context/ToastContext';
import InvoiceModal from '../components/InvoiceModal';
import ConfirmDialog from '../components/ConfirmDialog';

const createEmptyItem = (products) => {
  const first = products[0];
  return {
    productId: first ? first.id : '',
    productName: first ? first.name : '',
    quantity: '1',
    unit: first ? first.defaultUnit : 'BUNDLES',
    ratePerUnit: first ? String(first.defaultRate) : '0',
  };
};

export default function SalesPage() {
  const { showToast } = useToast();
  const [sales, setSales] = useState([]);
  const [shops, setShops] = useState([]);
  const [products, setProducts] = useState([]);
  const [shopRates, setShopRates] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');
  const [filterShop, setFilterShop] = useState('');

  // Form state
  const [editingSaleId, setEditingSaleId] = useState(null);
  const [shopId, setShopId] = useState('');
  const [saleDate, setSaleDate] = useState(todayISO());
  const [saleTime, setSaleTime] = useState(currentTimeHHMM());
  const [items, setItems] = useState([]);
  const [discount, setDiscount] = useState('0');
  const [paymentReceived, setPaymentReceived] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [notes, setNotes] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateIdempotencyKey());
  const [submitting, setSubmitting] = useState(false);

  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [confirmEditOpen, setConfirmEditOpen] = useState(false);

  const loadBaseData = useCallback(async () => {
    setLoading(true);
    try {
      const [shopList, prodList] = await Promise.all([
        apiGet('/shops?status=ACTIVE'),
        apiGet('/products?activeOnly=true'),
      ]);
      setShops(shopList);
      setProducts(prodList);
      setItems((prev) => (prev.length === 0 ? [createEmptyItem(prodList)] : prev));

      const params = new URLSearchParams();
      if (filterFrom) params.set('fromDate', filterFrom);
      if (filterTo) params.set('toDate', filterTo);
      if (filterShop) params.set('shopId', filterShop);
      const salesList = await apiGet(`/sales?${params.toString()}`);
      setSales(salesList);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [filterFrom, filterTo, filterShop, showToast]);

  useEffect(() => {
    loadBaseData();
  }, [loadBaseData]);

  // Load shop-specific rates when shop changes
  useEffect(() => {
    if (!shopId) {
      setShopRates([]);
      return;
    }
    apiGet(`/shops/${shopId}/rates`)
      .then((rates) => {
        setShopRates(rates);
        if (!editingSaleId) {
          setItems((prev) =>
            prev.map((row) => {
              const match = rates.find(
                (r) => String(r.productId) === String(row.productId) && r.unit === row.unit
              );
              return match ? { ...row, ratePerUnit: String(match.rate) } : row;
            })
          );
        }
      })
      .catch(() => {});
  }, [shopId, editingSaleId]);

  const resolveRate = (prodId, unit) => {
    const custom = shopRates.find(
      (r) => String(r.productId) === String(prodId) && r.unit === unit
    );
    if (custom) return String(custom.rate);
    const prod = products.find((p) => String(p.id) === String(prodId));
    return prod ? String(prod.defaultRate) : '0';
  };

  const handleProductChange = (idx, prodId) => {
    const prod = products.find((p) => String(p.id) === String(prodId));
    if (!prod) return;
    setItems((prev) =>
      prev.map((row, i) =>
        i === idx
          ? {
              ...row,
              productId: prod.id,
              productName: prod.name,
              unit: prod.defaultUnit,
              ratePerUnit: resolveRate(prod.id, prod.defaultUnit),
            }
          : row
      )
    );
  };

  const handleUnitChange = (idx, unit) => {
    setItems((prev) =>
      prev.map((row, i) =>
        i === idx
          ? {
              ...row,
              unit,
              ratePerUnit: row.productId ? resolveRate(row.productId, unit) : row.ratePerUnit,
            }
          : row
      )
    );
  };

  const updateItemField = (idx, field, val) => {
    setItems((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row)));
  };

  const addItemRow = () => {
    setItems((prev) => [...prev, createEmptyItem(products)]);
  };

  const removeItemRow = (idx) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const calculations = useMemo(() => {
    const subtotal = items.reduce((sum, item) => {
      const q = Number(item.quantity) || 0;
      const r = Number(item.ratePerUnit) || 0;
      return sum + q * r;
    }, 0);
    const disc = Number(discount) || 0;
    const finalAmount = Math.max(0, subtotal - disc);
    const paid = Number(paymentReceived) || 0;
    const remaining = Math.max(0, finalAmount - paid);
    return { subtotal, disc, finalAmount, paid, remaining };
  }, [items, discount, paymentReceived]);

  const resetForm = () => {
    setEditingSaleId(null);
    setShopId('');
    setSaleDate(todayISO());
    setSaleTime(currentTimeHHMM());
    setItems([createEmptyItem(products)]);
    setDiscount('0');
    setPaymentReceived('0');
    setPaymentMethod('CASH');
    setNotes('');
    setIdempotencyKey(generateIdempotencyKey());
  };

  const startEditSale = (sale) => {
    setEditingSaleId(sale.id);
    setShopId(String(sale.shopId));
    setSaleDate(sale.saleDate);
    setSaleTime(String(sale.saleTime).slice(0, 5));
    setItems(
      sale.items.map((it) => ({
        productId: it.productId || '',
        productName: it.productName,
        quantity: String(it.quantity),
        unit: it.unit,
        ratePerUnit: String(it.ratePerUnit),
      }))
    );
    setDiscount(String(sale.discount));
    setPaymentReceived(String(sale.paymentReceived));
    setPaymentMethod(sale.paymentMethod || 'CASH');
    setNotes(sale.notes || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const executeSubmit = async () => {
    if (!shopId) {
      showToast('Please select a shop before saving the sale.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        shopId: Number(shopId),
        saleDate,
        saleTime: saleTime.length === 5 ? `${saleTime}:00` : saleTime,
        items: items.map((it) => ({
          productId: it.productId ? Number(it.productId) : null,
          productName: it.productName,
          quantity: Number(it.quantity),
          unit: it.unit,
          ratePerUnit: Number(it.ratePerUnit),
        })),
        discount: Number(discount) || 0,
        paymentReceived: Number(paymentReceived) || 0,
        paymentMethod,
        notes,
        idempotencyKey: editingSaleId ? null : idempotencyKey,
      };

      let saved;
      if (editingSaleId) {
        saved = await apiPut(`/sales/${editingSaleId}`, payload);
        showToast(`Updated sale ${saved.transactionId} & recalculated invoice.`);
      } else {
        saved = await apiPost('/sales', payload);
        showToast(`Sale recorded! Invoice ${saved.invoiceNumber} generated.`);
        if (saved.invoiceId) {
          const inv = await apiGet(`/invoices/${saved.invoiceId}`);
          setSelectedInvoice(inv);
        }
      }
      resetForm();
      loadBaseData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
      setConfirmEditOpen(false);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (editingSaleId) {
      setConfirmEditOpen(true);
    } else {
      executeSubmit();
    }
  };

  const handleViewInvoice = async (invoiceId) => {
    try {
      const inv = await apiGet(`/invoices/${invoiceId}`);
      setSelectedInvoice(inv);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 tracking-tight">
          Daily Sales & Billing
        </h1>
        <p className="text-sm text-zinc-500 mt-0.5">
          Record daily rose deliveries with shop-specific rates, multi-item entries, and automatic invoice generation.
        </p>
      </div>

      {/* Sales Entry Form */}
      <form
        onSubmit={handleFormSubmit}
        className="rounded-xl border border-[#F0E2E5] bg-white p-4 sm:p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
          <h2 className="text-base font-bold text-zinc-900">
            {editingSaleId ? 'Edit Existing Sale Entry' : 'New Daily Sale Entry'}
          </h2>
          {editingSaleId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-rosebrand-700 hover:underline"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-1">
            <label className="block text-xs font-medium text-zinc-700 mb-1">
              Select Shop *
            </label>
            <select
              required
              value={shopId}
              onChange={(e) => setShopId(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-rosebrand-600 focus:outline-none"
            >
              <option value="">-- Choose Active Shop --</option>
              {shops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shopName} (Due: {formatINR(s.outstandingBalance)})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 sm:contents gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Sale Date *</label>
              <input
                type="date"
                required
                value={saleDate}
                onChange={(e) => setSaleDate(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Sale Time *</label>
              <input
                type="time"
                required
                value={saleTime}
                onChange={(e) => setSaleTime(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        </div>

        {/* Line Items */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-zinc-700">Rose Items</label>
            <button
              type="button"
              onClick={addItemRow}
              className="inline-flex items-center gap-1 rounded-lg border border-rosebrand-200 bg-rosebrand-50 px-3 py-1.5 text-xs font-semibold text-rosebrand-800 hover:bg-rosebrand-100"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Another Item</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {items.map((item, idx) => {
              const lineTotal = (Number(item.quantity) || 0) * (Number(item.ratePerUnit) || 0);
              return (
                <div
                  key={idx}
                  className="grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end rounded-lg border border-zinc-200 bg-[#FFF9FA] p-3"
                >
                  <div className="col-span-2 sm:col-span-4">
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      Product Name
                    </label>
                    <select
                      value={item.productId}
                      onChange={(e) => handleProductChange(idx, e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-sm"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      Quantity
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0.01"
                      required
                      value={item.quantity}
                      onChange={(e) => updateItemField(idx, 'quantity', e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-sm tabular-nums"
                    />
                  </div>

                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">Unit</label>
                    <select
                      value={item.unit}
                      onChange={(e) => handleUnitChange(idx, e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-sm"
                    >
                      <option value="BUNDLES">Bundles</option>
                      <option value="FLOWERS">Flowers</option>
                    </select>
                  </div>

                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      Rate / Unit (₹)
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      required
                      value={item.ratePerUnit}
                      onChange={(e) => updateItemField(idx, 'ratePerUnit', e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-sm tabular-nums"
                    />
                  </div>

                  <div className="col-span-1 sm:col-span-2 flex items-center justify-between sm:justify-end gap-2 pb-1">
                    <div className="sm:text-right">
                      <div className="text-[11px] text-zinc-400">Amount</div>
                      <div className="text-sm font-bold text-zinc-900 tabular-nums">
                        {formatINR(lineTotal)}
                      </div>
                    </div>
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeItemRow(idx)}
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                        title="Remove Item"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Totals & Payment */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2 border-t border-zinc-100">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Discount (Optional ₹)
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Payment Received (₹)
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                value={paymentReceived}
                onChange={(e) => setPaymentReceived(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              >
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-zinc-700 mb-1">Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Delivery notes, crate details, etc."
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="lg:col-span-5 rounded-xl border border-[#F0E2E5] bg-[#FFF9FA] p-4 space-y-2 text-sm">
            <div className="flex justify-between text-zinc-600">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatINR(calculations.subtotal)}</span>
            </div>
            <div className="flex justify-between text-zinc-600">
              <span>Discount</span>
              <span className="tabular-nums">- {formatINR(calculations.disc)}</span>
            </div>
            <div className="flex justify-between text-base font-bold text-zinc-900 border-t border-zinc-200 pt-2">
              <span>Final Bill Amount</span>
              <span className="tabular-nums">{formatINR(calculations.finalAmount)}</span>
            </div>
            <div className="flex justify-between text-emerald-700 font-medium">
              <span>Payment Received</span>
              <span className="tabular-nums">{formatINR(calculations.paid)}</span>
            </div>
            <div className="flex justify-between text-rosebrand-800 font-bold">
              <span>Remaining Balance</span>
              <span className="tabular-nums">{formatINR(calculations.remaining)}</span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-3 w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-rosebrand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rosebrand-800 disabled:opacity-60"
            >
              <Check className="h-4 w-4" />
              <span>
                {submitting
                  ? 'Saving Sale...'
                  : editingSaleId
                  ? 'Update Sale & Invoice'
                  : 'Save Sale & Generate Invoice'}
              </span>
            </button>
          </div>
        </div>
      </form>

      {/* Sales History */}
      <div className="rounded-xl border border-[#F0E2E5] bg-white overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-4 sm:px-5 py-4 border-b border-[#F0E2E5]">
          <h2 className="text-base font-semibold text-zinc-900">Sales History</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 md:flex items-center gap-2.5">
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
          <div className="p-8 text-center text-sm text-zinc-500">Loading sales...</div>
        ) : sales.length === 0 ? (
          <div className="p-8 text-center text-sm text-zinc-500">
            No sales entries recorded yet.
          </div>
        ) : (
          <>
            <div className="md:hidden divide-y divide-zinc-100">
              {sales.map((s) => (
                <div key={s.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-zinc-900 truncate">{s.shopName}</div>
                      <div className="text-xs text-zinc-500 tabular-nums">
                        {s.invoiceNumber || s.transactionId}
                      </div>
                      <div className="text-xs text-zinc-400">
                        {formatDate(s.saleDate)} • {formatTime(s.saleTime)}
                      </div>
                    </div>
                  </div>
                  <div className="text-xs text-zinc-600">
                    {s.items.map((it) => `${it.productName} (${it.quantity} ${it.unit})`).join(', ')}
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <div className="text-zinc-400">Final</div>
                      <div className="font-semibold tabular-nums">{formatINR(s.finalAmount)}</div>
                    </div>
                    <div>
                      <div className="text-zinc-400">Paid</div>
                      <div className="font-semibold text-emerald-700 tabular-nums">
                        {formatINR(s.paymentReceived)}
                      </div>
                    </div>
                    <div>
                      <div className="text-zinc-400">Remaining</div>
                      <div className="font-bold text-rosebrand-800 tabular-nums">
                        {formatINR(s.remainingBalance)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => startEditSale(s)}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                    {s.invoiceId && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleViewInvoice(s.invoiceId)}
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-semibold text-rosebrand-700 hover:bg-rosebrand-50"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>View Bill</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            apiDownload(
                              `/invoices/${s.invoiceId}/pdf`,
                              `invoice-${s.invoiceNumber}.pdf`
                            )
                          }
                          className="inline-flex items-center justify-center gap-1 rounded-lg bg-rosebrand-700 px-3 py-2 text-xs font-semibold text-white"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>PDF</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 text-left text-xs font-medium text-zinc-500">
                    <th className="py-3 px-5">Date & Time</th>
                    <th className="py-3 px-4">Transaction / Invoice</th>
                    <th className="py-3 px-4">Shop</th>
                    <th className="py-3 px-4">Items</th>
                    <th className="py-3 px-4 text-right">Final Amount</th>
                    <th className="py-3 px-4 text-right">Paid</th>
                    <th className="py-3 px-4 text-right">Remaining</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {sales.map((s) => (
                    <tr key={s.id} className="hover:bg-rosebrand-50/25">
                      <td className="py-3 px-5">
                        <div className="font-medium text-zinc-800">{formatDate(s.saleDate)}</div>
                        <div className="text-xs text-zinc-400">{formatTime(s.saleTime)}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-zinc-900 tabular-nums">
                          {s.invoiceNumber || s.transactionId}
                        </div>
                        <div className="text-xs text-zinc-400 tabular-nums">{s.transactionId}</div>
                      </td>
                      <td className="py-3 px-4 font-medium text-zinc-800">{s.shopName}</td>
                      <td className="py-3 px-4 text-xs text-zinc-600">
                        {s.items
                          .map((it) => `${it.productName} (${it.quantity} ${it.unit})`)
                          .join(', ')}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold tabular-nums">
                        {formatINR(s.finalAmount)}
                      </td>
                      <td className="py-3 px-4 text-right text-emerald-700 tabular-nums">
                        {formatINR(s.paymentReceived)}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-rosebrand-800 tabular-nums">
                        {formatINR(s.remainingBalance)}
                      </td>
                      <td className="py-3 px-5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEditSale(s)}
                            className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-100"
                            title="Edit Sale"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          {s.invoiceId && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleViewInvoice(s.invoiceId)}
                                className="rounded-lg border border-zinc-200 p-1.5 text-rosebrand-700 hover:bg-rosebrand-50"
                                title="View / Print Invoice"
                              >
                                <FileText className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  apiDownload(
                                    `/invoices/${s.invoiceId}/pdf`,
                                    `invoice-${s.invoiceNumber}.pdf`
                                  )
                                }
                                className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-100"
                                title="Download PDF"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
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
        open={confirmEditOpen}
        title="Confirm Sale Update?"
        message="Updating this sale will recalculate the linked invoice, payment status, and shop ledger running balance."
        confirmLabel="Update Sale"
        onConfirm={executeSubmit}
        onCancel={() => setConfirmEditOpen(false)}
      />

      <InvoiceModal invoice={selectedInvoice} onClose={() => setSelectedInvoice(null)} />
    </div>
  );
}
