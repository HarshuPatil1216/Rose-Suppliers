import { useEffect, useState } from 'react';
import { Download, Printer, X } from 'lucide-react';
import { apiDownload, apiGet } from '../lib/api';
import { formatDate, formatINR, formatQty, formatTime } from '../lib/format';
import { useToast } from '../context/ToastContext';

export default function InvoiceModal({ invoice, onClose }) {
  const { showToast } = useToast();
  const [settings, setSettings] = useState(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!invoice) return;
    apiGet('/settings').then(setSettings).catch(() => {});
  }, [invoice]);

  if (!invoice) return null;

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      await apiDownload(`/invoices/${invoice.id}/pdf`, `invoice-${invoice.invoiceNumber}.pdf`);
      showToast(`Downloaded PDF for ${invoice.invoiceNumber}`);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const statusStyle =
    invoice.paymentStatus === 'PAID'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : invoice.paymentStatus === 'PARTIAL'
      ? 'bg-amber-50 text-amber-700 border-amber-200'
      : 'bg-rosebrand-50 text-rosebrand-700 border-rosebrand-200';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 overflow-y-auto">
      <div className="w-full max-w-3xl rounded-xl border border-[#F0E2E5] bg-white overflow-hidden print-sheet my-auto">
        {/* Action Bar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#F0E2E5] bg-[#FFF9FA] px-6 py-3.5">
          <div className="text-sm font-semibold text-zinc-900">
            Invoice Preview — {invoice.invoiceNumber}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
            >
              <Printer className="h-4 w-4" />
              <span>Print Invoice</span>
            </button>
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rosebrand-700 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-rosebrand-800 disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              <span>{downloading ? 'Preparing PDF...' : 'Download PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100"
              aria-label="Close invoice preview"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Printable Invoice Content */}
        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row justify-between gap-4 border-b border-zinc-200 pb-5">
            <div className="flex items-start gap-3">
              {settings?.logoDataUrl && (
                <img
                  src={settings.logoDataUrl}
                  alt="Business Logo"
                  className="h-14 w-14 rounded-lg object-contain border border-zinc-200"
                />
              )}
              <div>
                <h2 className="font-display text-xl font-bold text-rosebrand-800">
                  {settings?.businessName || 'PRASHANT ROSE SUPPLIERS'}
                </h2>
                <p className="text-sm font-medium text-zinc-700">
                  Owner: {settings?.ownerName || 'Prashant Udagire'}
                </p>
                {settings?.businessAddress && (
                  <p className="text-xs text-zinc-500 mt-0.5 max-w-sm">
                    {settings.businessAddress}
                  </p>
                )}
                {settings?.contactNumber && (
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Contact: {settings.contactNumber}
                  </p>
                )}
              </div>
            </div>

            <div className="sm:text-right space-y-0.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Supply Invoice
              </div>
              <div className="text-base font-bold text-zinc-900 tabular-nums">
                {invoice.invoiceNumber}
              </div>
              <div className="text-sm text-zinc-600">
                Date: {formatDate(invoice.invoiceDate)}
              </div>
              <div className="text-sm text-zinc-600">
                Time: {formatTime(invoice.invoiceTime)}
              </div>
              <div className="text-xs text-zinc-400 tabular-nums">
                Txn: {invoice.transactionId}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-lg border border-[#F0E2E5] bg-[#FFF9FA] p-4">
            <div className="sm:col-span-2">
              <div className="text-xs font-medium text-zinc-400">Bill To (Shop)</div>
              <div className="mt-1 text-base font-semibold text-zinc-900">
                {invoice.shopName}
              </div>
              <div className="text-sm text-zinc-600">
                Owner: {invoice.shopOwnerName} • {invoice.shopMobile}
              </div>
              {invoice.shopAddress && (
                <div className="text-xs text-zinc-500 mt-0.5">{invoice.shopAddress}</div>
              )}
            </div>
            <div className="sm:text-right flex sm:flex-col justify-between sm:items-end items-center">
              <div className="text-xs font-medium text-zinc-400">Payment Status</div>
              <span
                className={`mt-1 inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusStyle}`}
              >
                {invoice.paymentStatus}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-left text-xs font-semibold text-zinc-500">
                  <th className="py-2.5 pr-3">#</th>
                  <th className="py-2.5 pr-3">Product</th>
                  <th className="py-2.5 px-3 text-right">Quantity</th>
                  <th className="py-2.5 px-3">Unit</th>
                  <th className="py-2.5 px-3 text-right">Rate</th>
                  <th className="py-2.5 pl-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {invoice.items?.map((item, idx) => (
                  <tr key={item.id || idx}>
                    <td className="py-2.5 pr-3 text-zinc-500 tabular-nums">{idx + 1}</td>
                    <td className="py-2.5 pr-3 font-medium text-zinc-900">
                      {item.productName}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums">
                      {formatQty(item.quantity)}
                    </td>
                    <td className="py-2.5 px-3 text-zinc-600">{item.unit}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">
                      {formatINR(item.ratePerUnit)}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-semibold text-zinc-900 tabular-nums">
                      {formatINR(item.lineAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col sm:flex-row justify-between gap-6 border-t border-zinc-200 pt-4">
            <div className="text-xs text-zinc-500 max-w-xs">
              {invoice.notes && (
                <div>
                  <span className="font-semibold text-zinc-700">Notes: </span>
                  {invoice.notes}
                </div>
              )}
            </div>

            <div className="w-full sm:w-72 space-y-2 text-sm">
              <div className="flex justify-between text-zinc-600">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatINR(invoice.subtotal)}</span>
              </div>
              <div className="flex justify-between text-zinc-600">
                <span>Discount</span>
                <span className="tabular-nums">- {formatINR(invoice.discount)}</span>
              </div>
              <div className="flex justify-between border-t border-zinc-200 pt-2 font-bold text-zinc-900 text-base">
                <span>Grand Total</span>
                <span className="tabular-nums">{formatINR(invoice.grandTotal)}</span>
              </div>
              <div className="flex justify-between text-emerald-700 font-medium">
                <span>Amount Paid</span>
                <span className="tabular-nums">{formatINR(invoice.amountPaid)}</span>
              </div>
              <div className="flex justify-between text-zinc-700 font-medium">
                <span>Remaining Balance (This Bill)</span>
                <span className="tabular-nums">{formatINR(invoice.remainingBalance)}</span>
              </div>
              <div className="flex justify-between text-zinc-500 text-xs pt-1 border-t border-dashed border-zinc-200">
                <span>Previous Outstanding</span>
                <span className="tabular-nums">{formatINR(invoice.previousOutstanding)}</span>
              </div>
              <div className="flex justify-between text-rosebrand-800 font-bold">
                <span>Total Closing Outstanding</span>
                <span className="tabular-nums">{formatINR(invoice.closingOutstanding)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
