import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { formatCurrency, formatDate } from '../utils/formatters';
import { Bell, RefreshCw, CheckCircle, Clock } from 'lucide-react';

const Reminders = () => {
  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [triggering, setTriggering] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const fetchReminders = async () => {
    try {
      const res = await api.get('/reminders');
      if (res.success) setReminders(res.data);
    } catch (err) {
      console.error('Failed to load reminders:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReminders();
  }, []);

  const handleTriggerSweep = async () => {
    setTriggering(true);
    setStatusMsg('');
    try {
      const res = await api.post('/reminders/trigger-sweep');
      if (res.success) {
        setStatusMsg(
          `Automated sweep finished: ${res.data.invoicesChecked} invoices evaluated, ${res.data.remindersCreated} new notifications dispatched, ${res.data.statusUpdated} overdue statuses updated.`
        );
        fetchReminders();
      }
    } catch (err) {
      setStatusMsg('Failed to run automated sweep');
    } finally {
      setTriggering(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Payment Reminders & Notices</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Automated and stage-based notifications triggered across the receivable lifecycle.
          </p>
        </div>
        <button
          onClick={handleTriggerSweep}
          disabled={triggering}
          className="inline-flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-sm font-medium transition shadow-sm disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${triggering ? 'animate-spin' : ''}`} />
          <span>{triggering ? 'Evaluating Schedule...' : 'Run Scheduled Sweep Now'}</span>
        </button>
      </div>

      {statusMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center space-x-2">
          <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
          </div>
        ) : reminders.length === 0 ? (
          <div className="text-center py-12">
            <Bell className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-600">No reminder events recorded yet.</p>
            <p className="text-xs text-slate-400 mt-1">Click "Run Scheduled Sweep Now" to evaluate invoices against reminder intervals.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Invoice #</th>
                  <th className="px-6 py-3.5">Recipient</th>
                  <th className="px-6 py-3.5">Stage</th>
                  <th className="px-6 py-3.5">Dispatched At</th>
                  <th className="px-6 py-3.5">Delivery Status</th>
                  <th className="px-6 py-3.5">Subject</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-normal">
                {reminders.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50/80 transition">
                    <td className="px-6 py-4 font-mono font-medium text-slate-900">
                      {r.invoiceId?.invoiceNumber || 'INV'}
                    </td>
                    <td className="px-6 py-4">
                      <p className="font-medium text-slate-900">{r.customerId?.name}</p>
                      <p className="text-xs text-slate-400">{r.recipientEmail}</p>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex px-2 py-0.5 rounded text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
                        {r.stage.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-xs">{formatDate(r.sentAt)}</td>
                    <td className="px-6 py-4">
                      <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {r.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-700 max-w-xs truncate" title={r.subject}>
                      {r.subject}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default Reminders;
