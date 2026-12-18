import { useCallback, useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { apiGet } from '../lib/api';
import { formatDate, formatINR, formatLocalISO, labelize, todayISO } from '../lib/format';
import { useToast } from '../context/ToastContext';

export default function ProfitLossPage() {
  const { showToast } = useToast();
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [toDate, setToDate] = useState(todayISO());
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadPL = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiGet(`/reports/profit-loss?fromDate=${fromDate}&toDate=${toDate}`);
      setReport(data);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, showToast]);

  useEffect(() => {
    loadPL();
  }, [loadPL]);

  const setPreset = (type) => {
    const now = new Date();
    if (type === 'THIS_MONTH') {
      setFromDate(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`);
      setToDate(todayISO());
    } else if (type === 'LAST_MONTH') {
      const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const last = new Date(now.getFullYear(), now.getMonth(), 0);
      setFromDate(formatLocalISO(first));
      setToDate(formatLocalISO(last));
    } else if (type === 'THIS_YEAR') {
      setFromDate(`${now.getFullYear()}-01-01`);
      setToDate(todayISO());
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 tracking-tight">
            Profit & Loss Statement
          </h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            Clear financial separation between Sales Revenue, Cash Collections, Receivables, Farm Expenses, and Net Profit.
          </p>
        </div>
        <div className="space-y-2 sm:space-y-0 sm:flex sm:flex-wrap sm:items-center gap-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setPreset('THIS_MONTH')}
              className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-rosebrand-50"
            >
              This Month
            </button>
            <button
              type="button"
              onClick={() => setPreset('LAST_MONTH')}
              className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-rosebrand-50"
            >
              Last Month
            </button>
            <button
              type="button"
              onClick={() => setPreset('THIS_YEAR')}
              className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-rosebrand-50"
            >
              This Year
            </button>
          </div>
          <div className="grid grid-cols-2 sm:flex gap-2">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full min-w-0 rounded-lg border border-zinc-200 bg-white px-2.5 py-2 sm:py-1.5 text-xs"
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full min-w-0 rounded-lg border border-zinc-200 bg-white px-2.5 py-2 sm:py-1.5 text-xs"
            />
          </div>
        </div>
      </div>

      {loading && !report ? (
        <div className="p-8 text-sm text-zinc-500">Calculating Profit & Loss...</div>
      ) : (
        report && (
          <>
            {/* Top Highlights */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-xl border border-[#F0E2E5] bg-white p-5">
                <div className="text-xs font-medium text-zinc-500">
                  Total Sales Revenue (Accrual)
                </div>
                <div className="mt-1.5 text-2xl font-bold text-zinc-900 tabular-nums">
                  {formatINR(report.totalSales)}
                </div>
                <div className="mt-1 text-xs text-zinc-400">
                  {formatDate(report.fromDate)} – {formatDate(report.toDate)}
                </div>
              </div>

              <div className="rounded-xl border border-[#F0E2E5] bg-white p-5">
                <div className="text-xs font-medium text-zinc-500">
                  Total Payments Received (Cash Flow)
                </div>
                <div className="mt-1.5 text-2xl font-bold text-emerald-700 tabular-nums">
                  {formatINR(report.totalPaymentsReceived)}
                </div>
                <div className="mt-1 text-xs text-zinc-400">
                  Actual cash / UPI / bank collected
                </div>
              </div>

              <div className="rounded-xl border border-[#F0E2E5] bg-white p-5">
                <div className="text-xs font-medium text-zinc-500">
                  Total Business Expenses
                </div>
                <div className="mt-1.5 text-2xl font-bold text-rosebrand-800 tabular-nums">
                  {formatINR(report.totalExpenses)}
                </div>
                <div className="mt-1 text-xs text-zinc-400">
                  Farm inputs + operational expenses
                </div>
              </div>

              <div className="rounded-xl border border-[#F0E2E5] bg-white p-5">
                <div className="text-xs font-medium text-zinc-500">
                  Net Profit / Loss (Sales - Expenses)
                </div>
                <div
                  className={`mt-1.5 text-2xl font-bold tabular-nums ${
                    Number(report.netProfitOrLoss) >= 0
                      ? 'text-emerald-700'
                      : 'text-rosebrand-700'
                  }`}
                >
                  {formatINR(report.netProfitOrLoss)}
                </div>
                <div className="mt-1 text-xs text-zinc-400">
                  Cash Surplus: {formatINR(report.netCashFlow)}
                </div>
              </div>
            </div>

            {/* Detailed Breakdown + Chart */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-6 rounded-xl border border-[#F0E2E5] bg-white overflow-hidden">
                <div className="px-4 sm:px-5 py-4 border-b border-[#F0E2E5]">
                  <h2 className="text-base font-semibold text-zinc-900">
                    Financial Statement Breakdown
                  </h2>
                </div>
                <div className="divide-y divide-zinc-100 text-sm">
                  <div className="flex justify-between gap-3 px-4 sm:px-5 py-3">
                    <span className="font-medium text-zinc-700">Total Sales Revenue</span>
                    <span className="font-bold text-zinc-900 tabular-nums shrink-0">
                      {formatINR(report.totalSales)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 px-4 sm:px-5 py-3 bg-emerald-50/30">
                    <span className="text-zinc-600">Total Payments Received (Cash Flow)</span>
                    <span className="font-semibold text-emerald-700 tabular-nums shrink-0">
                      {formatINR(report.totalPaymentsReceived)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 px-4 sm:px-5 py-3">
                    <span className="text-zinc-600">Current Outstanding Receivables (All Shops)</span>
                    <span className="font-semibold text-amber-700 tabular-nums shrink-0">
                      {formatINR(report.outstandingReceivables)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 px-4 sm:px-5 py-3">
                    <span className="text-zinc-600">Medicine & Fertilizer Expenses</span>
                    <span className="tabular-nums shrink-0">
                      {formatINR(report.medicineAndFertilizerExpenses)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 px-4 sm:px-5 py-3">
                    <span className="text-zinc-600">Farm Maintenance Expenses</span>
                    <span className="tabular-nums shrink-0">
                      {formatINR(report.farmMaintenanceExpenses)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 px-4 sm:px-5 py-3 font-medium">
                    <span className="text-zinc-700">Total Farm Expenses</span>
                    <span className="tabular-nums shrink-0">{formatINR(report.totalFarmExpenses)}</span>
                  </div>
                  <div className="flex justify-between gap-3 px-4 sm:px-5 py-3">
                    <span className="text-zinc-600">Total Other Operational Expenses</span>
                    <span className="tabular-nums shrink-0">{formatINR(report.totalOtherExpenses)}</span>
                  </div>
                  <div className="flex justify-between gap-3 px-4 sm:px-5 py-3 bg-[#FFF9FA] font-semibold">
                    <span className="text-zinc-900">Total Expenses</span>
                    <span className="text-rosebrand-800 tabular-nums shrink-0">
                      {formatINR(report.totalExpenses)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 px-4 sm:px-5 py-4 bg-rosebrand-50/50 text-base font-bold">
                    <span className="text-zinc-900">Net Profit / Loss</span>
                    <span
                      className={`tabular-nums shrink-0 ${
                        Number(report.netProfitOrLoss) >= 0
                          ? 'text-emerald-700'
                          : 'text-rosebrand-800'
                      }`}
                    >
                      {formatINR(report.netProfitOrLoss)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 min-w-0 rounded-xl border border-[#F0E2E5] bg-white p-4 sm:p-5">
                <div className="mb-4">
                  <h2 className="text-base font-semibold text-zinc-900">
                    Expense Breakdown by Category
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Combined view of Medicine & Fertilizer purchases and operational expenses (no duplication)
                  </p>
                </div>
                {report.expenseBreakdown?.length ? (
                  <div className="h-64 sm:h-72 w-full min-w-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={report.expenseBreakdown.map((b) => ({
                          ...b,
                          label: labelize(b.category),
                        }))}
                        layout="vertical"
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#F3E8EA" horizontal={false} />
                        <XAxis type="number" tick={{ fontSize: 11, fill: '#71717A' }} axisLine={false} tickLine={false} />
                        <YAxis dataKey="label" type="category" width={115} tick={{ fontSize: 10, fill: '#3F3F46' }} axisLine={false} tickLine={false} />
                        <Tooltip formatter={(val) => formatINR(val)} />
                        <Bar dataKey="amount" name="Expense" fill="#BE123C" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-64 sm:h-72 flex items-center justify-center text-sm text-zinc-400">
                    No expenses recorded in this period.
                  </div>
                )}
              </div>
            </div>
          </>
        )
      )}
    </div>
  );
}
