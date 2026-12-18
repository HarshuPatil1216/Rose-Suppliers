import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, FileText, Plus, Save } from 'lucide-react';
import { apiDownload, apiGet, apiPost, apiPut } from '../lib/api';
import { formatDate, formatINR, formatQty, formatTime, todayISO } from '../lib/format';
import { useToast } from '../context/ToastContext';
import InvoiceModal from '../components/InvoiceModal';

export default function ShopProfilePage() {
  const { id } = useParams();
  const { showToast } = useToast();
  const [profile, setProfile] = useState(null);
  const [ledgerData, setLedgerData] = useState(null);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [tab, setTab] = useState('LEDGER'); // LEDGER | BILLS | RATES
  const [loading, setLoading] = useState(true);
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  const [adjOpen, setAdjOpen] = useState(false);
  const [adjForm, setAdjForm] = useState({
    entryDate: todayISO(),
    adjustmentType: 'CREDIT',
    amount: '',
    description: '',
  });

  const [rateEdits, setRateEdits] = useState({});

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const p = await apiGet(`/shops/${id}`);
      setProfile(p);
      const initialRates = {};
      p.productRates?.forEach((r) => {
        initialRates[`${r.productId}:${r.unit}`] = String(r.rate);
      });
      setRateEdits(initialRates);

      const params = new URLSearchParams();
      if (fromDate) params.set('fromDate', fromDate);
      if (toDate) params.set('toDate', toDate);
      const l = await apiGet(`/shops/${id}/ledger?${params.toString()}`);
      setLedgerData(l);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [id, fromDate, toDate, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDownloadLedgerPdf = async () => {
    try {
      const params = new URLSearchParams();
      if (fromDate) params.set('fromDate', fromDate);
      if (toDate) params.set('toDate', toDate);
      await apiDownload(`/shops/${id}/ledger/pdf?${params.toString()}`, `shop-ledger-${id}.pdf`);
      showToast('Shop ledger PDF downloaded.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleAddAdjustment = async (e) => {
    e.preventDefault();
    try {
      await apiPost(`/shops/${id}/ledger/adjustments`, {
        ...adjForm,
        amount: Number(adjForm.amount),
      });
      showToast('Ledger adjustment recorded.');
      setAdjOpen(false);
      setAdjForm({ entryDate: todayISO(), adjustmentType: 'CREDIT', amount: '', description: '' });
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSaveRate = async (rateItem) => {
    const val = Number(rateEdits[`${rateItem.productId}:${rateItem.unit}`]);
    if (Number.isNaN(val) || val < 0) {
      showToast('Please enter a valid rate.', 'error');
      return;
    }
    try {
      await apiPut(`/shops/${id}/rates`, {
        productId: rateItem.productId,
        unit: rateItem.unit,
        customRate: val,
      });
      showToast(`Saved custom rate for ${rateItem.productName}`);
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading && !profile) {
    return <div className="p-8 text-sm text-zinc-500">Loading shop profile...</div>;
  }

  if (!profile) return null;
  const shop = profile.shop;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <Link
            to="/shops"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-rosebrand-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Shops</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-zinc-900">{shop.shopName}</h1>
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                shop.status === 'ACTIVE'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-zinc-100 text-zinc-600'
              }`}
            >
              {shop.status}
            </span>
          </div>
          <p className="text-sm text-zinc-500 break-words">
            Owner: {shop.ownerName} • Mobile: {shop.mobileNumber}
            {shop.address ? ` • ${shop.address}` : ''}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setAdjOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#F0E2E5] bg-white px-3.5 py-2.5 sm:py-2 text-sm font-medium text-zinc-700 hover:bg-rosebrand-50"
          >
            <Plus className="h-4 w-4" />
            <span>Ledger Adjustment</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadLedgerPdf}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-rosebrand-700 px-4 py-2.5 sm:py-2 text-sm font-semibold text-white hover:bg-rosebrand-800"
          >
            <Download className="h-4 w-4" />
            <span>Download Ledger PDF</span>
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#F0E2E5] bg-white p-4">
          <div className="text-xs font-medium text-zinc-500">Total Roses Purchased</div>
          <div className="mt-1.5 text-lg font-bold text-zinc-900 tabular-nums">
            {formatQty(shop.totalRosesBundles)} Bundles / {formatQty(shop.totalRosesFlowers)} Flowers
          </div>
        </div>
        <div className="rounded-xl border border-[#F0E2E5] bg-white p-4">
          <div className="text-xs font-medium text-zinc-500">Total Sales</div>
          <div className="mt-1.5 text-xl font-bold text-zinc-900 tabular-nums">
            {formatINR(shop.totalSales)}
          </div>
        </div>
        <div className="rounded-xl border border-[#F0E2E5] bg-white p-4">
          <div className="text-xs font-medium text-zinc-500">Total Amount Paid</div>
          <div className="mt-1.5 text-xl font-bold text-emerald-700 tabular-nums">
            {formatINR(shop.totalPaid)}
          </div>
        </div>
        <div className="rounded-xl border border-[#F0E2E5] bg-white p-4">
          <div className="text-xs font-medium text-zinc-500">Current Outstanding Balance</div>
          <div className="mt-1.5 text-xl font-bold text-rosebrand-800 tabular-nums">
            {formatINR(shop.outstandingBalance)}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[#F0E2E5] gap-5 sm:gap-6 overflow-x-auto">
        {[
          { key: 'LEDGER', label: 'Customer Ledger' },
          { key: 'BILLS', label: `Previous Bills (${profile.invoices?.length || 0})` },
          { key: 'RATES', label: 'Shop Custom Rates' },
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

      {tab === 'LEDGER' && ledgerData && (
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 rounded-xl border border-[#F0E2E5] bg-white p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:flex md:items-end gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">From Date</label>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-full rounded-lg border border-zinc-200 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">To Date</label>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-full rounded-lg border border-zinc-200 px-3 py-1.5 text-sm"
                />
              </div>
              {(fromDate || toDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setFromDate('');
                    setToDate('');
                  }}
                  className="text-left md:pb-2 text-xs font-medium text-rosebrand-700 hover:underline"
                >
                  Clear Dates
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-3 sm:gap-5 text-sm">
              <div>
                <span className="text-zinc-500">Opening: </span>
                <strong className="tabular-nums">{formatINR(ledgerData.openingBalance)}</strong>
              </div>
              <div>
                <span className="text-zinc-500">New Sales: </span>
                <strong className="tabular-nums">{formatINR(ledgerData.totalSales)}</strong>
              </div>
              <div>
                <span className="text-zinc-500">Payments: </span>
                <strong className="text-emerald-700 tabular-nums">
                  {formatINR(ledgerData.totalPayments)}
                </strong>
              </div>
              <div>
                <span className="text-zinc-500">Closing: </span>
                <strong className="text-rosebrand-800 tabular-nums">
                  {formatINR(ledgerData.closingBalance)}
                </strong>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#F0E2E5] bg-white overflow-hidden">
            {ledgerData.entries.length === 0 ? (
              <div className="p-8 text-center text-sm text-zinc-500">
                No ledger transactions found for the selected period.
              </div>
            ) : (
              <>
                <div className="md:hidden divide-y divide-zinc-100">
                  {ledgerData.entries.map((entry) => (
                    <div key={entry.id} className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-zinc-900">
                            {entry.referenceNumber || entry.entryType}
                          </div>
                          <div className="text-xs text-zinc-400">
                            {formatDate(entry.entryDate)} • {formatTime(entry.entryTime)}
                          </div>
                        </div>
                        <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700">
                          {entry.entryType}
                        </span>
                      </div>
                      <div className="text-xs text-zinc-600">{entry.description}</div>
                      <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                        <div>
                          <div className="text-zinc-400">Debit</div>
                          <div className="font-medium tabular-nums">
                            {Number(entry.debitAmount) > 0 ? formatINR(entry.debitAmount) : '—'}
                          </div>
                        </div>
                        <div>
                          <div className="text-zinc-400">Credit</div>
                          <div className="font-medium text-emerald-700 tabular-nums">
                            {Number(entry.creditAmount) > 0 ? formatINR(entry.creditAmount) : '—'}
                          </div>
                        </div>
                        <div>
                          <div className="text-zinc-400">Balance</div>
                          <div className="font-bold text-zinc-900 tabular-nums">
                            {formatINR(entry.runningBalance)}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-zinc-200 text-left text-xs font-medium text-zinc-500">
                        <th className="py-3 px-5">Date & Time</th>
                        <th className="py-3 px-4">Type</th>
                        <th className="py-3 px-4">Reference</th>
                        <th className="py-3 px-4">Description</th>
                        <th className="py-3 px-4 text-right">Debit (Sale)</th>
                        <th className="py-3 px-4 text-right">Credit (Paid)</th>
                        <th className="py-3 px-5 text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {ledgerData.entries.map((entry) => (
                        <tr key={entry.id}>
                          <td className="py-3 px-5 text-zinc-700">
                            <div>{formatDate(entry.entryDate)}</div>
                            <div className="text-xs text-zinc-400">{formatTime(entry.entryTime)}</div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700">
                              {entry.entryType}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-medium text-zinc-800 tabular-nums">
                            {entry.referenceNumber || '—'}
                          </td>
                          <td className="py-3 px-4 text-zinc-600">{entry.description}</td>
                          <td className="py-3 px-4 text-right tabular-nums">
                            {Number(entry.debitAmount) > 0 ? formatINR(entry.debitAmount) : '—'}
                          </td>
                          <td className="py-3 px-4 text-right text-emerald-700 tabular-nums">
                            {Number(entry.creditAmount) > 0 ? formatINR(entry.creditAmount) : '—'}
                          </td>
                          <td className="py-3 px-5 text-right font-semibold text-zinc-900 tabular-nums">
                            {formatINR(entry.runningBalance)}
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

      {tab === 'BILLS' && (
        <div className="rounded-xl border border-[#F0E2E5] bg-white overflow-hidden">
          {profile.invoices.length === 0 ? (
            <div className="p-8 text-center text-sm text-zinc-500">
              No previous bills for this shop yet.
            </div>
          ) : (
            <>
              <div className="md:hidden divide-y divide-zinc-100">
                {profile.invoices.map((inv) => (
                  <div key={inv.id} className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-zinc-900 tabular-nums">{inv.invoiceNumber}</div>
                        <div className="text-xs text-zinc-400">{formatDate(inv.invoiceDate)}</div>
                      </div>
                      <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-semibold">
                        {inv.paymentStatus}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <div className="text-zinc-400">Total</div>
                        <div className="font-semibold tabular-nums">{formatINR(inv.grandTotal)}</div>
                      </div>
                      <div>
                        <div className="text-zinc-400">Paid</div>
                        <div className="font-semibold text-emerald-700 tabular-nums">{formatINR(inv.amountPaid)}</div>
                      </div>
                      <div>
                        <div className="text-zinc-400">Balance</div>
                        <div className="font-bold text-rosebrand-800 tabular-nums">{formatINR(inv.remainingBalance)}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedInvoice(inv)}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 py-2 text-xs font-semibold text-rosebrand-700 hover:bg-rosebrand-50"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>View / PDF</span>
                    </button>
                  </div>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 text-left text-xs font-medium text-zinc-500">
                      <th className="py-3 px-5">Invoice No</th>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4 text-right">Grand Total</th>
                      <th className="py-3 px-4 text-right">Amount Paid</th>
                      <th className="py-3 px-4 text-right">Balance</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {profile.invoices.map((inv) => (
                      <tr key={inv.id}>
                        <td className="py-3 px-5 font-semibold text-zinc-900 tabular-nums">
                          {inv.invoiceNumber}
                        </td>
                        <td className="py-3 px-4 text-zinc-600">{formatDate(inv.invoiceDate)}</td>
                        <td className="py-3 px-4 text-right tabular-nums">{formatINR(inv.grandTotal)}</td>
                        <td className="py-3 px-4 text-right text-emerald-700 tabular-nums">
                          {formatINR(inv.amountPaid)}
                        </td>
                        <td className="py-3 px-4 text-right text-rosebrand-800 font-medium tabular-nums">
                          {formatINR(inv.remainingBalance)}
                        </td>
                        <td className="py-3 px-4">
                          <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-semibold">
                            {inv.paymentStatus}
                          </span>
                        </td>
                        <td className="py-3 px-5 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedInvoice(inv)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-rosebrand-700 hover:underline"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            <span>View / PDF</span>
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
      )}

      {tab === 'RATES' && (
        <div className="rounded-xl border border-[#F0E2E5] bg-white overflow-hidden">
          <div className="px-4 sm:px-5 py-4 border-b border-zinc-100 text-xs text-zinc-500">
            Configure shop-specific rates for rose products. These rates auto-fill when creating
            daily sales for this shop.
          </div>

          <div className="md:hidden divide-y divide-zinc-100">
            {profile.productRates.map((r) => {
              const key = `${r.productId}:${r.unit}`;
              return (
                <div key={key} className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-zinc-900">{r.productName}</div>
                      <div className="text-xs text-zinc-500">{r.unit}</div>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        r.isCustom
                          ? 'bg-rosebrand-50 text-rosebrand-700'
                          : 'bg-zinc-100 text-zinc-600'
                      }`}
                    >
                      {r.isCustom ? 'Custom Rate' : 'Default'}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      value={rateEdits[key] ?? ''}
                      onChange={(e) => setRateEdits({ ...rateEdits, [key]: e.target.value })}
                      className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveRate(r)}
                      className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800 shrink-0"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>Save</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-left text-xs font-medium text-zinc-500">
                  <th className="py-3 px-5">Rose Product</th>
                  <th className="py-3 px-4">Unit</th>
                  <th className="py-3 px-4">Rate Type</th>
                  <th className="py-3 px-4">Rate Per Unit (₹)</th>
                  <th className="py-3 px-5 text-right">Save</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {profile.productRates.map((r) => {
                  const key = `${r.productId}:${r.unit}`;
                  return (
                    <tr key={key}>
                      <td className="py-3 px-5 font-medium text-zinc-900">{r.productName}</td>
                      <td className="py-3 px-4 text-zinc-600">{r.unit}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                            r.isCustom
                              ? 'bg-rosebrand-50 text-rosebrand-700'
                              : 'bg-zinc-100 text-zinc-600'
                          }`}
                        >
                          {r.isCustom ? 'Custom Shop Rate' : 'Default Rate'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={rateEdits[key] ?? ''}
                          onChange={(e) => setRateEdits({ ...rateEdits, [key]: e.target.value })}
                          className="w-32 rounded-lg border border-zinc-300 px-3 py-1.5 text-sm tabular-nums"
                        />
                      </td>
                      <td className="py-3 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => handleSaveRate(r)}
                          className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800"
                        >
                          <Save className="h-3.5 w-3.5" />
                          <span>Save Rate</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Adjustment Modal */}
      {adjOpen && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-zinc-950/40 p-3 sm:p-4 overflow-y-auto overscroll-contain">
          <div className="w-full max-w-md rounded-xl border border-[#F0E2E5] bg-white p-5 sm:p-6 my-4 sm:my-auto max-h-[92dvh] overflow-y-auto">
            <h2 className="text-lg font-bold text-zinc-900">Record Ledger Adjustment</h2>
            <form onSubmit={handleAddAdjustment} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={adjForm.entryDate}
                  onChange={(e) => setAdjForm({ ...adjForm, entryDate: e.target.value })}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Adjustment Type
                </label>
                <select
                  value={adjForm.adjustmentType}
                  onChange={(e) => setAdjForm({ ...adjForm, adjustmentType: e.target.value })}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                >
                  <option value="CREDIT">Credit (Reduces Shop Balance)</option>
                  <option value="DEBIT">Debit (Increases Shop Balance)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Amount (₹)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  required
                  value={adjForm.amount}
                  onChange={(e) => setAdjForm({ ...adjForm, amount: e.target.value })}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Reason / Description
                </label>
                <input
                  type="text"
                  required
                  value={adjForm.description}
                  onChange={(e) => setAdjForm({ ...adjForm, description: e.target.value })}
                  placeholder="e.g., Damaged bundle credit note"
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAdjOpen(false)}
                  className="rounded-lg border border-zinc-200 px-4 py-2.5 sm:py-2 text-sm font-medium text-zinc-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-rosebrand-700 px-4 py-2.5 sm:py-2 text-sm font-semibold text-white"
                >
                  Save Adjustment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <InvoiceModal invoice={selectedInvoice} onClose={() => setSelectedInvoice(null)} />
    </div>
  );
}
