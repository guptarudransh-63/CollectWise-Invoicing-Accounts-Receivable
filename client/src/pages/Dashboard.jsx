import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { formatCurrency, formatDate, getStatusBadgeClass } from '../utils/formatters';
import {
  TrendingUp,
  AlertCircle,
  FileCheck2,
  Clock,
  ArrowUpRight,
  Plus,
  CreditCard,
  Building
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';

const Dashboard = () => {
  const [metrics, setMetrics] = useState(null);
  const [trends, setTrends] = useState([]);
  const [recentInvoices, setRecentInvoices] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const [overviewRes, trendRes, invoicesRes] = await Promise.all([
          api.get('/reports/overview'),
          api.get('/reports/collections'),
          api.get('/invoices?limit=5')
        ]);

        if (overviewRes.success) setMetrics(overviewRes.data);
        if (trendRes.success) {
          // Format trend data for Recharts (convert to major units for chart)
          const formattedTrend = trendRes.data.map(t => ({
            ...t,
            invoiced: t.invoicedInPaisa / 100,
            collected: t.collectedInPaisa / 100
          }));
          setTrends(formattedTrend);
        }
        if (invoicesRes.success) setRecentInvoices(invoicesRes.data);
      } catch (err) {
        console.error('Failed to load dashboard:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Top Banner & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Receivables Dashboard</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Real-time financial status, open receivables, and collections performance.
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <Link
            to="/invoices/new"
            className="inline-flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-sm font-medium transition shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Create Invoice</span>
          </Link>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Invoiced
            </span>
            <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">
            {formatCurrency(metrics?.totalInvoicedInPaisa)}
          </p>
          <div className="flex items-center space-x-1 text-xs text-slate-500 mt-2">
            <span>{metrics?.totalInvoicesIssued || 0} issued invoices</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Collected
            </span>
            <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
              <FileCheck2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-emerald-600 mt-2">
            {formatCurrency(metrics?.totalCollectedInPaisa)}
          </p>
          <div className="flex items-center space-x-1 text-xs text-slate-500 mt-2">
            <span>{metrics?.totalPaymentTransactions || 0} payments confirmed</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Outstanding Receivables
            </span>
            <div className="p-2 rounded-xl bg-amber-50 text-amber-600">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">
            {formatCurrency(metrics?.totalOutstandingReceivablesInPaisa)}
          </p>
          <div className="flex items-center space-x-1 text-xs text-slate-500 mt-2">
            <span>{metrics?.partiallyPaidInvoicesCount || 0} partially paid</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Overdue Receivables
            </span>
            <div className="p-2 rounded-xl bg-rose-50 text-rose-600">
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-rose-600 mt-2">
            {formatCurrency(metrics?.overdueReceivablesInPaisa)}
          </p>
          <div className="flex items-center space-x-1 text-xs text-rose-600 font-medium mt-2">
            <span>{metrics?.overdueInvoicesCount || 0} overdue invoices</span>
          </div>
        </div>
      </div>

      {/* Chart Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Billing vs Collections (Last 6 Months)</h2>
              <p className="text-xs text-slate-500 mt-0.5">Tracking revenue recognized vs cash in bank (₹)</p>
            </div>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trends} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorInvoiced" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorCollected" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(val) => `₹${val / 1000}k`} />
                <Tooltip
                  formatter={(value) => [`₹${value.toLocaleString('en-IN')}`, '']}
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                />
                <Area type="monotone" dataKey="invoiced" name="Invoiced" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#colorInvoiced)" />
                <Area type="monotone" dataKey="collected" name="Collected" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorCollected)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Outstanding Customers */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900">Top Receivables by Customer</h2>
              <Link to="/reports" className="text-xs text-emerald-600 hover:underline font-medium">
                View Aging
              </Link>
            </div>
            <div className="space-y-4">
              {metrics?.topDebtors?.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">No outstanding balances currently.</p>
              ) : (
                metrics?.topDebtors?.map((debtor) => (
                  <div key={debtor.customerId} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div>
                      <p className="text-xs font-semibold text-slate-900">{debtor.name}</p>
                      <p className="text-[11px] text-slate-500">{debtor.companyName || debtor.email}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold text-slate-900">{formatCurrency(debtor.outstandingInPaisa)}</p>
                      <span className="text-[10px] text-slate-400">{debtor.invoiceCount} open invoice(s)</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Invoices Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Recent Invoices</h2>
            <p className="text-xs text-slate-500 mt-0.5">Latest invoicing activity and real-time status</p>
          </div>
          <Link
            to="/invoices"
            className="text-xs text-emerald-600 hover:text-emerald-700 font-medium inline-flex items-center space-x-1"
          >
            <span>View all invoices</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="px-6 py-3.5">Invoice #</th>
                <th className="px-6 py-3.5">Customer</th>
                <th className="px-6 py-3.5">Due Date</th>
                <th className="px-6 py-3.5">Total Amount</th>
                <th className="px-6 py-3.5">Outstanding</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-normal">
              {recentInvoices.map((inv) => (
                <tr key={inv._id} className="hover:bg-slate-50/80 transition">
                  <td className="px-6 py-4 font-mono font-medium text-slate-900">
                    <Link to={`/invoices/${inv._id}`} className="hover:text-emerald-600">
                      {inv.invoiceNumber || 'DRAFT'}
                    </Link>
                  </td>
                  <td className="px-6 py-4">
                    <p className="font-medium text-slate-900">{inv.customerId?.name}</p>
                    <p className="text-xs text-slate-400">{inv.customerId?.companyName}</p>
                  </td>
                  <td className="px-6 py-4">{formatDate(inv.dueDate)}</td>
                  <td className="px-6 py-4 font-semibold text-slate-900">
                    {formatCurrency(inv.totalAmountInPaisa)}
                  </td>
                  <td className="px-6 py-4 font-semibold text-slate-900">
                    {formatCurrency(inv.outstandingBalanceInPaisa)}
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getStatusBadgeClass(inv.status)}`}>
                      {inv.status.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <Link
                      to={`/invoices/${inv._id}`}
                      className="text-xs font-medium text-emerald-600 hover:text-emerald-700"
                    >
                      View Details
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
