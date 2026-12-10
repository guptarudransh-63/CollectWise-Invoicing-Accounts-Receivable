import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { formatCurrency, formatDate } from '../utils/formatters';
import { Download, PieChart, Clock, AlertTriangle, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';

const AgingReports = () => {
  const [agingData, setAgingData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAging = async () => {
      try {
        const res = await api.get('/reports/aging');
        if (res.success) setAgingData(res.data);
      } catch (err) {
        console.error('Failed to load aging report:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchAging();
  }, []);

  const handleExportCSV = async () => {
    try {
      window.open('/api/v1/reports/export', '_blank');
    } catch (err) {
      alert('Failed to export CSV report');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  const buckets = agingData?.buckets || {};

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Accounts Receivable Aging Report</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Breakdown of unpaid balances grouped by delinquency age buckets (Not yet due, 1–30, 31–60, 61–90, &gt;90 days).
          </p>
        </div>
        <button
          onClick={handleExportCSV}
          className="inline-flex items-center space-x-2 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 px-4 py-2 rounded-xl text-sm font-medium transition shadow-sm"
        >
          <Download className="w-4 h-4 text-slate-500" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Aging Bucket Grid */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        {Object.entries(buckets).map(([key, bucket]) => {
          let cardStyle = 'border-slate-200 bg-white';
          let textStyle = 'text-slate-900';
          if (key === 'over90') {
            cardStyle = 'border-rose-300 bg-rose-50/50';
            textStyle = 'text-rose-700';
          } else if (key === 'days61_90' || key === 'days31_60') {
            cardStyle = 'border-amber-200 bg-amber-50/30';
            textStyle = 'text-amber-800';
          }

          return (
            <div key={key} className={`p-5 rounded-2xl border shadow-sm ${cardStyle}`}>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{bucket.label}</p>
              <p className={`text-xl font-bold mt-2 ${textStyle}`}>
                {formatCurrency(bucket.balanceInPaisa)}
              </p>
              <div className="flex items-center justify-between mt-3 text-xs text-slate-500">
                <span>{bucket.count} invoice(s)</span>
                <span className="font-semibold text-slate-700">{bucket.percentage}% of total</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Detailed Categorized Invoices */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Unpaid Receivables Breakdown</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Total Outstanding Portfolio: <span className="font-semibold text-slate-900">{formatCurrency(agingData?.totalOutstandingInPaisa)}</span>
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="px-6 py-3.5">Invoice #</th>
                <th className="px-6 py-3.5">Customer</th>
                <th className="px-6 py-3.5">Due Date</th>
                <th className="px-6 py-3.5">Days Overdue</th>
                <th className="px-6 py-3.5">Aging Category</th>
                <th className="px-6 py-3.5">Outstanding Balance</th>
                <th className="px-6 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-normal">
              {agingData?.invoices?.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50/80 transition">
                  <td className="px-6 py-4 font-mono font-medium text-slate-900">{inv.invoiceNumber}</td>
                  <td className="px-6 py-4">
                    <p className="font-medium text-slate-900">{inv.customer?.name}</p>
                    <p className="text-xs text-slate-400">{inv.customer?.companyName}</p>
                  </td>
                  <td className="px-6 py-4 text-xs">{formatDate(inv.dueDate)}</td>
                  <td className="px-6 py-4">
                    <span className={`text-xs font-semibold ${inv.daysOverdue > 0 ? 'text-rose-600' : 'text-slate-500'}`}>
                      {inv.daysOverdue > 0 ? `${inv.daysOverdue} days` : 'On time'}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-flex px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700">
                      {buckets[inv.agingBucket]?.label}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-bold text-slate-900">
                    {formatCurrency(inv.outstandingBalanceInPaisa)}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <Link
                      to={`/invoices/${inv.id}`}
                      className="text-xs font-medium text-emerald-600 hover:text-emerald-700 inline-flex items-center space-x-1"
                    >
                      <span>Collect</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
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

export default AgingReports;
