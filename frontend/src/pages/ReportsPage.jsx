import { useCallback, useEffect, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { apiDownload, apiGet } from '../lib/api';
import { formatDate, formatINR, formatLocalISO, formatQty, labelize, todayISO } from '../lib/format';
import { useToast } from '../context/ToastContext';

export default function ReportsPage() {
  const { showToast } = useToast();
  const [preset, setPreset] = useState('MONTHLY');
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [toDate, setToDate] = useState(todayISO());
  const [tab, setTab] = useState('SHOPS'); // SHOPS | PRODUCTS | PAYMENTS | EXPENSES | SALES
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const applyPreset = (p) => {
    setPreset(p);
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
    } else if (p === 'YEARLY') {
      setFromDate(`${now.getFullYear()}-01-01`);
      setToDate(today);
    }
  };

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiGet(`/reports/comprehensive?fromDate=${fromDate}&toDate=${toDate}`);
      setReport(data);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, showToast]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleExportPdf = async () => {
    try {
      await apiDownload(
        `/reports/export/pdf?fromDate=${fromDate}&toDate=${toDate}`,
        `prashant-rose-report-${fromDate}-to-${toDate}.pdf`
      );
      showToast('Exported PDF report.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleExportExcel = async () => {
    try {
      await apiDownload(
        `/reports/export/excel?fromDate=${fromDate}&toDate=${toDate}`,
        `prashant-rose-report-${fromDate}-to-${toDate}.xlsx`
      );
      showToast('Exported Excel report.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 tracking-tight">
            Business Reports & Exports
          </h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            Daily, weekly, monthly, and yearly breakdowns by shop, rose product, expense, and payment method.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:flex gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#F0E2E5] bg-white px-3.5 py-2.5 sm:py-2 text-sm font-medium text-zinc-800 hover:bg-emerald-50 hover:text-emerald-800"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-rosebrand-700 px-4 py-2.5 sm:py-2 text-sm font-semibold text-white hover:bg-rosebrand-800"
          >
            <Download className="h-4 w-4" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Period Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-xl border border-[#F0E2E5] bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          {['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY', 'CUSTOM'].map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => applyPreset(p)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                preset === p
                  ? 'bg-rosebrand-700 text-white'
                  : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
              }`}
            >
              {labelize(p)}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 sm:flex items-center gap-2">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setPreset('CUSTOM');
              setFromDate(e.target.value);
            }}
            className="w-full min-w-0 rounded-lg border border-zinc-200 px-2.5 py-2 md:py-1.5 text-xs"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setPreset('CUSTOM');
              setToDate(e.target.value);
            }}
            className="w-full min-w-0 rounded-lg border border-zinc-200 px-2.5 py-2 md:py-1.5 text-xs"
          />
        </div>
      </div>

      {report && (
        <>
          {/* Period Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-[#F0E2E5] bg-white p-4">
              <div className="text-xs font-medium text-zinc-500">Period Sales</div>
              <div className="mt-1 text-xl font-bold text-zinc-900 tabular-nums">
                {formatINR(report.profitLoss.totalSales)}
              </div>
            </div>
            <div className="rounded-xl border border-[#F0E2E5] bg-white p-4">
              <div className="text-xs font-medium text-zinc-500">Payments Collected</div>
              <div className="mt-1 text-xl font-bold text-emerald-700 tabular-nums">
                {formatINR(report.profitLoss.totalPaymentsReceived)}
              </div>
            </div>
            <div className="rounded-xl border border-[#F0E2E5] bg-white p-4">
              <div className="text-xs font-medium text-zinc-500">Total Expenses</div>
              <div className="mt-1 text-xl font-bold text-rosebrand-800 tabular-nums">
                {formatINR(report.profitLoss.totalExpenses)}
              </div>
            </div>
            <div className="rounded-xl border border-[#F0E2E5] bg-white p-4">
              <div className="text-xs font-medium text-zinc-500">Net Profit / Loss</div>
              <div
                className={`mt-1 text-xl font-bold tabular-nums ${
                  Number(report.profitLoss.netProfitOrLoss) >= 0
                    ? 'text-emerald-700'
                    : 'text-rosebrand-800'
                }`}
              >
                {formatINR(report.profitLoss.netProfitOrLoss)}
              </div>
            </div>
          </div>

          {/* Report Tabs */}
          <div className="flex border-b border-[#F0E2E5] gap-5 sm:gap-6 overflow-x-auto">
            {[
              { key: 'SHOPS', label: 'Shop-Wise Report' },
              { key: 'PRODUCTS', label: 'Product-Wise Report' },
              { key: 'PAYMENTS', label: 'Payment Report' },
              { key: 'EXPENSES', label: 'Expense Report' },
              { key: 'SALES', label: 'Sales Transactions' },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`pb-3 text-sm font-semibold border-b-2 whitespace-nowrap ${
                  tab === t.key
                    ? 'border-rosebrand-700 text-rosebrand-800'
                    : 'border-transparent text-zinc-500 hover:text-zinc-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-[#F0E2E5] bg-white overflow-hidden">
            {loading ? (
              <div className="p-8 text-center text-sm text-zinc-500">Generating report...</div>
            ) : tab === 'SHOPS' ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[520px]">
                  <thead>
                    <tr className="border-b border-zinc-200 text-left text-xs font-medium text-zinc-500">
                      <th className="py-3 px-5">Shop Name</th>
                      <th className="py-3 px-4 text-right">Sales in Period</th>
                      <th className="py-3 px-4 text-right">Payments in Period</th>
                      <th className="py-3 px-5 text-right">Current Outstanding</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {report.shopWiseReport.map((r) => (
                      <tr key={r.shopId}>
                        <td className="py-3 px-5 font-semibold text-zinc-900">{r.shopName}</td>
                        <td className="py-3 px-4 text-right tabular-nums">{formatINR(r.totalSales)}</td>
                        <td className="py-3 px-4 text-right text-emerald-700 tabular-nums">
                          {formatINR(r.totalPaid)}
                        </td>
                        <td className="py-3 px-5 text-right font-bold text-rosebrand-800 tabular-nums">
                          {formatINR(r.outstanding)}
                        </td>
                      </tr>
                    ))}
                    {report.shopWiseReport.length === 0 && (
                      <tr>
                        <td colSpan={4} className="p-8 text-center text-zinc-400">
                          No shop activity in this period.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            ) : tab === 'PRODUCTS' ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[480px]">
                  <thead>
                    <tr className="border-b border-zinc-200 text-left text-xs font-medium text-zinc-500">
                      <th className="py-3 px-5">Rose Product</th>
                      <th className="py-3 px-4 text-right">Flowers Sold</th>
                      <th className="py-3 px-4 text-right">Bundles Sold</th>
                      <th className="py-3 px-5 text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {report.productWiseReport.map((r) => (
                      <tr key={r.productName}>
                        <td className="py-3 px-5 font-semibold text-zinc-900">{r.productName}</td>
                        <td className="py-3 px-4 text-right tabular-nums">
                          {formatQty(r.flowersQuantity)}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums">
                          {formatQty(r.bundlesQuantity)}
                        </td>
                        <td className="py-3 px-5 text-right font-bold text-rosebrand-800 tabular-nums">
                          {formatINR(r.totalRevenue)}
                        </td>
                      </tr>
                    ))}
                    {report.productWiseReport.length === 0 && (
                      <tr>
                        <td colSpan={4} className="p-8 text-center text-zinc-400">
                          No product sales in this period.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            ) : tab === 'PAYMENTS' ? (
              <div className="divide-y divide-zinc-100">
                <div className="p-4 bg-[#FFF9FA] flex flex-wrap gap-4 sm:gap-6 text-sm">
                  {report.paymentMethodReport.map((m) => (
                    <div key={m.category}>
                      <span className="text-zinc-500">{labelize(m.category)}: </span>
                      <strong className="tabular-nums">{formatINR(m.amount)}</strong>
                    </div>
                  ))}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm min-w-[520px]">
                    <thead>
                      <tr className="border-b border-zinc-200 text-left text-xs font-medium text-zinc-500">
                        <th className="py-3 px-5">Date</th>
                        <th className="py-3 px-4">Reference</th>
                        <th className="py-3 px-4">Shop</th>
                        <th className="py-3 px-4">Method</th>
                        <th className="py-3 px-5 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {report.payments.map((p) => (
                        <tr key={p.id}>
                          <td className="py-3 px-5 text-zinc-700">{formatDate(p.paymentDate)}</td>
                          <td className="py-3 px-4 font-medium tabular-nums">{p.paymentReference}</td>
                          <td className="py-3 px-4">{p.shopName}</td>
                          <td className="py-3 px-4">{labelize(p.paymentMethod)}</td>
                          <td className="py-3 px-5 text-right font-semibold text-emerald-700 tabular-nums">
                            {formatINR(p.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : tab === 'EXPENSES' ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[540px]">
                  <thead>
                    <tr className="border-b border-zinc-200 text-left text-xs font-medium text-zinc-500">
                      <th className="py-3 px-5">Date</th>
                      <th className="py-3 px-4">Source</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Description</th>
                      <th className="py-3 px-5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {report.medicinePurchases.map((mp) => (
                      <tr key={`mp-${mp.id}`}>
                        <td className="py-3 px-5 text-zinc-700">{formatDate(mp.purchaseDate)}</td>
                        <td className="py-3 px-4 text-xs text-rosebrand-700 font-medium">
                          Medicine / Fertilizer
                        </td>
                        <td className="py-3 px-4">{labelize(mp.category)}</td>
                        <td className="py-3 px-4">
                          {mp.medicineName} ({formatQty(mp.quantity)} {mp.unit})
                        </td>
                        <td className="py-3 px-5 text-right font-semibold tabular-nums">
                          {formatINR(mp.totalAmount)}
                        </td>
                      </tr>
                    ))}
                    {report.expenses.map((ex) => (
                      <tr key={`ex-${ex.id}`}>
                        <td className="py-3 px-5 text-zinc-700">{formatDate(ex.expenseDate)}</td>
                        <td className="py-3 px-4 text-xs text-zinc-500">Operational</td>
                        <td className="py-3 px-4">{labelize(ex.category)}</td>
                        <td className="py-3 px-4">{ex.description}</td>
                        <td className="py-3 px-5 text-right font-semibold tabular-nums">
                          {formatINR(ex.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[500px]">
                  <thead>
                    <tr className="border-b border-zinc-200 text-left text-xs font-medium text-zinc-500">
                      <th className="py-3 px-5">Date</th>
                      <th className="py-3 px-4">Txn ID</th>
                      <th className="py-3 px-4">Shop</th>
                      <th className="py-3 px-4 text-right">Final Amount</th>
                      <th className="py-3 px-5 text-right">Paid</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {report.sales.map((s) => (
                      <tr key={s.id}>
                        <td className="py-3 px-5 text-zinc-700">{formatDate(s.saleDate)}</td>
                        <td className="py-3 px-4 font-medium tabular-nums">{s.transactionId}</td>
                        <td className="py-3 px-4">{s.shopName}</td>
                        <td className="py-3 px-4 text-right font-semibold tabular-nums">
                          {formatINR(s.finalAmount)}
                        </td>
                        <td className="py-3 px-5 text-right text-emerald-700 tabular-nums">
                          {formatINR(s.paymentReceived)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
