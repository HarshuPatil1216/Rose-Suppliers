import { useCallback, useEffect, useState } from 'react';
import { Download, Eye, Search, FileText } from 'lucide-react';
import { apiDownload, apiGet } from '../lib/api';
import { formatDate, formatINR, formatTime } from '../lib/format';
import { useToast } from '../context/ToastContext';
import InvoiceModal from '../components/InvoiceModal';

export default function InvoicesPage() {
  const { showToast } = useToast();
  const [invoices, setInvoices] = useState([]);
  const [shops, setShops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [shopId, setShopId] = useState('');
  const [status, setStatus] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  useEffect(() => {
    apiGet('/shops').then(setShops).catch(() => {});
  }, []);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (shopId) params.set('shopId', shopId);
      if (status !== 'ALL') params.set('status', status);
      if (fromDate) params.set('fromDate', fromDate);
      if (toDate) params.set('toDate', toDate);
      const data = await apiGet(`/invoices?${params.toString()}`);
      setInvoices(data);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [search, shopId, status, fromDate, toDate, showToast]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const handleDownloadPdf = async (inv) => {
    try {
      await apiDownload(`/invoices/${inv.id}/pdf`, `invoice-${inv.invoiceNumber}.pdf`);
      showToast(`Downloaded ${inv.invoiceNumber}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 tracking-tight">Invoices & Bills</h1>
        <p className="text-sm text-zinc-500 mt-0.5">
          Search bills by invoice number, filter by shop or date, preview, print, or download PDF invoices.
        </p>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 rounded-xl border border-[#F0E2E5] bg-white p-4">
        <div className="relative sm:col-span-2 lg:col-span-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by invoice number, transaction ID, or shop..."
            className="w-full rounded-lg border border-zinc-200 pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <select
          value={shopId}
          onChange={(e) => setShopId(e.target.value)}
          className="rounded-lg border border-zinc-200 px-3 py-2 text-sm"
        >
          <option value="">All Shops</option>
          {shops.map((s) => (
            <option key={s.id} value={s.id}>
              {s.shopName}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-lg border border-zinc-200 px-3 py-2 text-sm"
        >
          <option value="ALL">All Statuses</option>
          <option value="PAID">Paid</option>
          <option value="PARTIAL">Partial</option>
          <option value="PENDING">Pending</option>
        </select>
        <div className="grid grid-cols-2 gap-2 sm:col-span-2 lg:col-span-1">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-full min-w-0 rounded-lg border border-zinc-200 px-2 py-2 text-xs"
            title="From Date"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full min-w-0 rounded-lg border border-zinc-200 px-2 py-2 text-xs"
            title="To Date"
          />
        </div>
      </div>

      {/* Invoices List / Table */}
      <div className="rounded-xl border border-[#F0E2E5] bg-white overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-zinc-500">Loading invoices...</div>
        ) : invoices.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <FileText className="h-8 w-8 mx-auto text-rosebrand-300" />
            <div className="text-sm font-medium text-zinc-700">No invoices match your filters</div>
          </div>
        ) : (
          <>
            <div className="md:hidden divide-y divide-zinc-100">
              {invoices.map((inv) => (
                <div key={inv.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-zinc-900 tabular-nums">
                        {inv.invoiceNumber}
                      </div>
                      <div className="text-sm font-medium text-zinc-700 truncate">
                        {inv.shopName}
                      </div>
                      <div className="text-xs text-zinc-400">
                        {formatDate(inv.invoiceDate)} • {formatTime(inv.invoiceTime)}
                      </div>
                    </div>
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold shrink-0 ${
                        inv.paymentStatus === 'PAID'
                          ? 'bg-emerald-50 text-emerald-700'
                          : inv.paymentStatus === 'PARTIAL'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-rosebrand-50 text-rosebrand-700'
                      }`}
                    >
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
                      <div className="font-semibold text-emerald-700 tabular-nums">
                        {formatINR(inv.amountPaid)}
                      </div>
                    </div>
                    <div>
                      <div className="text-zinc-400">Due</div>
                      <div className="font-bold text-rosebrand-800 tabular-nums">
                        {formatINR(inv.remainingBalance)}
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setSelectedInvoice(inv)}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-rosebrand-50"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>View / Print</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadPdf(inv)}
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-rosebrand-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rosebrand-800"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>PDF</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 text-left text-xs font-medium text-zinc-500">
                    <th className="py-3 px-5">Invoice Number</th>
                    <th className="py-3 px-4">Date & Time</th>
                    <th className="py-3 px-4">Shop Name</th>
                    <th className="py-3 px-4 text-right">Grand Total</th>
                    <th className="py-3 px-4 text-right">Paid</th>
                    <th className="py-3 px-4 text-right">Remaining</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-rosebrand-50/25">
                      <td className="py-3 px-5 font-semibold text-zinc-900 tabular-nums">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-3 px-4">
                        <div>{formatDate(inv.invoiceDate)}</div>
                        <div className="text-xs text-zinc-400">{formatTime(inv.invoiceTime)}</div>
                      </td>
                      <td className="py-3 px-4 font-medium text-zinc-800">{inv.shopName}</td>
                      <td className="py-3 px-4 text-right font-semibold tabular-nums">
                        {formatINR(inv.grandTotal)}
                      </td>
                      <td className="py-3 px-4 text-right text-emerald-700 tabular-nums">
                        {formatINR(inv.amountPaid)}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-rosebrand-800 tabular-nums">
                        {formatINR(inv.remainingBalance)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
                            inv.paymentStatus === 'PAID'
                              ? 'bg-emerald-50 text-emerald-700'
                              : inv.paymentStatus === 'PARTIAL'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-rosebrand-50 text-rosebrand-700'
                          }`}
                        >
                          {inv.paymentStatus}
                        </span>
                      </td>
                      <td className="py-3 px-5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedInvoice(inv)}
                            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-rosebrand-50 hover:text-rosebrand-800"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>View / Print</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadPdf(inv)}
                            className="inline-flex items-center gap-1 rounded-lg bg-rosebrand-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-rosebrand-800"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>PDF</span>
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

      <InvoiceModal invoice={selectedInvoice} onClose={() => setSelectedInvoice(null)} />
    </div>
  );
}
