import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Plus, RefreshCw, CreditCard, FileText } from 'lucide-react';
import { apiGet } from '../lib/api';
import { formatDate, formatINR, formatQty } from '../lib/format';
import { useToast } from '../context/ToastContext';
import InvoiceModal from '../components/InvoiceModal';

function KpiCard({ label, value, subline, tone = 'neutral' }) {
  const valueTone =
    tone === 'rose'
      ? 'text-rosebrand-800'
      : tone === 'green'
      ? 'text-emerald-700'
      : tone === 'amber'
      ? 'text-amber-700'
      : 'text-zinc-900';

  return (
    <div className="rounded-xl border border-[#F0E2E5] bg-white p-4 min-w-0">
      <div className="text-xs font-medium text-zinc-500">{label}</div>
      <div className={`mt-1.5 text-lg sm:text-xl font-bold tabular-nums break-words ${valueTone}`}>
        {value}
      </div>
      {subline && <div className="mt-1 text-xs text-zinc-400">{subline}</div>}
    </div>
  );
}

export default function DashboardPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGet('/dashboard');
      setData(res);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 max-w-full rounded-lg bg-rosebrand-100/50 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="h-24 rounded-xl bg-white border border-[#F0E2E5] animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const d = data || {};
  const todayRosesLabel = `${formatQty(d.todayBundlesSold)} Bundles / ${formatQty(d.todayFlowersSold)} Flowers`;
  const totalRosesLabel = `${formatQty(d.totalBundlesSold)} Bundles / ${formatQty(d.totalFlowersSold)} Flowers`;

  return (
    <div className="space-y-6 min-w-0">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 tracking-tight">
            Business Overview
          </h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            Live rose supply sales, collections, farm expenses, and shop receivables.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#F0E2E5] bg-white px-3 py-2.5 sm:py-2 text-sm font-medium text-zinc-700 hover:bg-rosebrand-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <Link
            to="/payments"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#F0E2E5] bg-white px-3.5 py-2.5 sm:py-2 text-sm font-medium text-zinc-800 hover:bg-rosebrand-50"
          >
            <CreditCard className="h-4 w-4 text-rosebrand-700" />
            <span>Record Payment</span>
          </Link>
          <Link
            to="/sales"
            className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-rosebrand-700 px-4 py-2.5 sm:py-2 text-sm font-semibold text-white hover:bg-rosebrand-800"
          >
            <Plus className="h-4 w-4" />
            <span>New Sale Entry</span>
          </Link>
        </div>
      </div>

      {/* 10 Real-Time KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <KpiCard label="Today's Total Sales" value={formatINR(d.todayTotalSales)} tone="rose" />
        <KpiCard label="Today's Roses Sold" value={todayRosesLabel} />
        <KpiCard label="Today's Income" value={formatINR(d.todayIncome)} tone="green" subline="Payments received today" />
        <KpiCard label="Today's Expenses" value={formatINR(d.todayExpenses)} subline="Farm + operational" />
        <KpiCard
          label="Total Pending Payments"
          value={formatINR(d.totalPendingPayments)}
          tone={Number(d.totalPendingPayments) > 0 ? 'amber' : 'neutral'}
          subline="Outstanding receivables"
        />

        <KpiCard label="Monthly Sales" value={formatINR(d.monthlySales)} />
        <KpiCard label="Monthly Expenses" value={formatINR(d.monthlyExpenses)} />
        <KpiCard
          label="Monthly Profit"
          value={formatINR(d.monthlyProfit)}
          tone={Number(d.monthlyProfit) >= 0 ? 'green' : 'rose'}
          subline="Monthly Sales - Expenses"
        />
        <KpiCard
          label="Total Shops"
          value={`${d.totalShops ?? 0}`}
          subline={`${d.activeShops ?? 0} active shops`}
        />
        <KpiCard label="Total Roses Sold" value={totalRosesLabel} subline="All recorded sales" />
      </div>

      {/* Row 1 Charts: Daily Sales Graph + Monthly Income vs Expenses */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 min-w-0 rounded-xl border border-[#F0E2E5] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-zinc-900">Daily Sales Graph</h2>
              <p className="text-xs text-zinc-500">Last 14 days sales revenue (₹)</p>
            </div>
          </div>
          <div className="h-56 sm:h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={d.dailySalesGraph || []}>
                <defs>
                  <linearGradient id="roseFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#BE123C" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#BE123C" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#F3E8EA" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#71717A' }} axisLine={false} tickLine={false} />
                <YAxis width={48} tick={{ fontSize: 11, fill: '#71717A' }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(val) => formatINR(val)} />
                <Area
                  type="monotone"
                  dataKey="sales"
                  name="Daily Sales"
                  stroke="#BE123C"
                  strokeWidth={2.2}
                  fill="url(#roseFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 min-w-0 rounded-xl border border-[#F0E2E5] bg-white p-4 sm:p-5">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-zinc-900">Monthly Income vs Expenses</h2>
            <p className="text-xs text-zinc-500">Last 6 months payments received vs total expenses</p>
          </div>
          <div className="h-56 sm:h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.monthlyFinanceGraph || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F3E8EA" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#71717A' }} axisLine={false} tickLine={false} />
                <YAxis width={48} tick={{ fontSize: 11, fill: '#71717A' }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(val) => formatINR(val)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="income" name="Income Received" fill="#15803D" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill="#BE123C" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 2 Charts: Monthly Profit & Loss + Shop-Wise Sales + Roses Quantity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="min-w-0 rounded-xl border border-[#F0E2E5] bg-white p-4 sm:p-5">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-zinc-900">Monthly Profit & Loss</h2>
            <p className="text-xs text-zinc-500">Net profit trend across recent months</p>
          </div>
          <div className="h-56 sm:h-60 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={d.monthlyFinanceGraph || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F3E8EA" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#71717A' }} axisLine={false} tickLine={false} />
                <YAxis width={48} tick={{ fontSize: 11, fill: '#71717A' }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(val) => formatINR(val)} />
                <Line type="monotone" dataKey="profit" name="Net Profit" stroke="#9F1239" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="min-w-0 rounded-xl border border-[#F0E2E5] bg-white p-4 sm:p-5">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-zinc-900">Shop-Wise Sales</h2>
            <p className="text-xs text-zinc-500">Top customer shops by total sales</p>
          </div>
          {d.shopWiseSales?.length ? (
            <div className="h-56 sm:h-60 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={d.shopWiseSales.slice(0, 6)} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#F3E8EA" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#71717A' }} axisLine={false} tickLine={false} />
                  <YAxis dataKey="shopName" type="category" width={85} tick={{ fontSize: 11, fill: '#3F3F46' }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(val) => formatINR(val)} />
                  <Bar dataKey="totalSales" name="Total Sales" fill="#BE123C" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-56 sm:h-60 flex items-center justify-center text-sm text-zinc-400">
              No shop sales recorded yet.
            </div>
          )}
        </div>

        <div className="min-w-0 rounded-xl border border-[#F0E2E5] bg-white p-4 sm:p-5">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-zinc-900">Roses Quantity Report</h2>
            <p className="text-xs text-zinc-500">Quantity sold by rose variety</p>
          </div>
          {d.rosesQuantityReport?.length ? (
            <div className="h-56 sm:h-60 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={d.rosesQuantityReport.slice(0, 6)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F3E8EA" vertical={false} />
                  <XAxis dataKey="productName" tick={{ fontSize: 10, fill: '#71717A' }} axisLine={false} tickLine={false} />
                  <YAxis width={40} tick={{ fontSize: 11, fill: '#71717A' }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="bundlesQuantity" name="Bundles" fill="#BE123C" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="flowersQuantity" name="Flowers" fill="#FB7185" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-56 sm:h-60 flex items-center justify-center text-sm text-zinc-400">
              No rose product sales recorded yet.
            </div>
          )}
        </div>
      </div>

      {/* Recent Invoices */}
      <div className="rounded-xl border border-[#F0E2E5] bg-white overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-4 border-b border-[#F0E2E5]">
          <div>
            <h2 className="text-base font-semibold text-zinc-900">Recent Invoices</h2>
            <p className="text-xs text-zinc-500">Latest supply bills generated from daily sales</p>
          </div>
          <Link to="/invoices" className="text-sm font-medium text-rosebrand-700 hover:underline shrink-0">
            View All
          </Link>
        </div>

        {d.recentInvoices?.length ? (
          <>
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-zinc-100">
              {d.recentInvoices.map((inv) => (
                <div key={inv.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-zinc-900 tabular-nums">{inv.invoiceNumber}</div>
                      <div className="text-sm font-medium text-zinc-700 truncate">{inv.shopName}</div>
                      <div className="text-xs text-zinc-400">{formatDate(inv.invoiceDate)}</div>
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
                  <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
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
                      <div className="font-semibold text-rosebrand-800 tabular-nums">{formatINR(inv.remainingBalance)}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedInvoice(inv)}
                    className="w-full mt-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 py-2 text-xs font-semibold text-rosebrand-700 hover:bg-rosebrand-50"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>View / Print Bill</span>
                  </button>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 text-left text-xs font-medium text-zinc-500">
                    <th className="py-3 px-5">Invoice No</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Shop Name</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-4 text-right">Paid</th>
                    <th className="py-3 px-4 text-right">Balance</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {d.recentInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-rosebrand-50/30">
                      <td className="py-3 px-5 font-semibold text-zinc-900 tabular-nums">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-3 px-4 text-zinc-600">{formatDate(inv.invoiceDate)}</td>
                      <td className="py-3 px-4 font-medium text-zinc-800">{inv.shopName}</td>
                      <td className="py-3 px-4 text-right tabular-nums font-medium">
                        {formatINR(inv.grandTotal)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-emerald-700">
                        {formatINR(inv.amountPaid)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-rosebrand-800 font-medium">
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
                      <td className="py-3 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedInvoice(inv)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-rosebrand-700 hover:underline"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>View Bill</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="p-8 text-center text-sm text-zinc-500">
            No invoices yet. Create your first daily sale entry to automatically generate an invoice.
          </div>
        )}
      </div>

      <InvoiceModal invoice={selectedInvoice} onClose={() => setSelectedInvoice(null)} />
    </div>
  );
}
