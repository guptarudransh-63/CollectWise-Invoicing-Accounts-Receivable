import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { formatDate } from '../utils/formatters';
import { ShieldCheck, History } from 'lucide-react';

const AuditLogs = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLogs = async () => {
      try {
        const res = await api.get('/audit-logs?limit=100');
        if (res.success) setLogs(res.data);
      } catch (err) {
        console.error('Failed to load audit logs:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchLogs();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Audit Trail & Security Logs</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Immutable ledger of financial and business actions for accounting audits and viva demonstration.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
          </div>
        ) : logs.length === 0 ? (
          <div className="text-center py-12">
            <ShieldCheck className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-600">No audit events recorded yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Timestamp</th>
                  <th className="px-6 py-3.5">Actor</th>
                  <th className="px-6 py-3.5">Action</th>
                  <th className="px-6 py-3.5">Resource</th>
                  <th className="px-6 py-3.5">Metadata / Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-normal">
                {logs.map((l) => (
                  <tr key={l._id} className="hover:bg-slate-50/80 transition text-xs">
                    <td className="px-6 py-4 font-mono text-slate-400">{new Date(l.createdAt).toLocaleString('en-IN')}</td>
                    <td className="px-6 py-4 font-medium text-slate-900">{l.actorName}</td>
                    <td className="px-6 py-4">
                      <span className="inline-flex px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-800">
                        {l.action}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-mono text-slate-500">{l.resourceType}</td>
                    <td className="px-6 py-4 font-mono text-[11px] text-slate-600 max-w-sm truncate" title={JSON.stringify(l.metadata)}>
                      {JSON.stringify(l.metadata)}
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

export default AuditLogs;
