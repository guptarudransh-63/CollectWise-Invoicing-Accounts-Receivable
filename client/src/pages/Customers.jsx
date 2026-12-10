import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { formatCurrency } from '../utils/formatters';
import { Users, Plus, Search, Building, Mail, Phone, ArrowUpRight } from 'lucide-react';

const Customers = () => {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedSummary, setSelectedSummary] = useState(null);

  // New customer form state
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [taxId, setTaxId] = useState('');
  const [formLoading, setFormLoading] = useState(false);

  const fetchCustomers = async () => {
    try {
      const res = await api.get('/customers?limit=50');
      if (res.success) setCustomers(res.data);
    } catch (err) {
      console.error('Failed to load customers:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  const handleCreateCustomer = async (e) => {
    e.preventDefault();
    setFormLoading(true);
    try {
      const res = await api.post('/customers', {
        name,
        companyName,
        email,
        phone,
        taxId
      });
      if (res.success) {
        setShowAddModal(false);
        setName('');
        setCompanyName('');
        setEmail('');
        setPhone('');
        setTaxId('');
        fetchCustomers();
      }
    } catch (err) {
      alert(err.message || 'Failed to create customer');
    } finally {
      setFormLoading(false);
    }
  };

  const handleViewSummary = async (customerId) => {
    try {
      const res = await api.get(`/customers/${customerId}/summary`);
      if (res.success) {
        setSelectedSummary(res.data);
      }
    } catch (err) {
      alert('Failed to load customer financial summary');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Customer Directory</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage debtors, billing information, and authoritative receivables totals.
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-sm font-medium transition shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>Add Customer</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Customer Name</th>
                  <th className="px-6 py-3.5">Company</th>
                  <th className="px-6 py-3.5">Contact</th>
                  <th className="px-6 py-3.5">Tax ID / GSTIN</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Financials</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-normal">
                {customers.map((c) => (
                  <tr key={c._id} className="hover:bg-slate-50/80 transition">
                    <td className="px-6 py-4 font-semibold text-slate-900">{c.name}</td>
                    <td className="px-6 py-4 text-slate-700">{c.companyName || '-'}</td>
                    <td className="px-6 py-4 text-xs">
                      <p className="text-slate-800">{c.email}</p>
                      <p className="text-slate-400">{c.phone || '-'}</p>
                    </td>
                    <td className="px-6 py-4 font-mono text-xs">{c.taxId || '-'}</td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${c.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                        {c.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => handleViewSummary(c._id)}
                        className="text-xs font-medium text-emerald-600 hover:text-emerald-700"
                      >
                        View Balances
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Customer Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <h3 className="text-base font-semibold text-slate-900 mb-2">Add New Customer</h3>
            <p className="text-xs text-slate-500 mb-4">Create customer account for invoicing and receivable tracking.</p>

            <form onSubmit={handleCreateCustomer} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Customer / Contact Name <span className="text-rose-500">*</span></label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Company / Organization Name</label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Email Address <span className="text-rose-500">*</span></label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Phone Number</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Tax ID / GSTIN</label>
                <input
                  type="text"
                  value={taxId}
                  onChange={(e) => setTaxId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formLoading}
                  className="px-4 py-2 rounded-xl text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
                >
                  {formLoading ? 'Creating...' : 'Save Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customer Financial Summary Modal */}
      {selectedSummary && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl">
            <h3 className="text-base font-bold text-slate-900 mb-1">Authoritative Financial Summary</h3>
            <p className="text-xs text-slate-500 mb-4">{selectedSummary.customer?.name} ({selectedSummary.customer?.companyName})</p>

            <div className="grid grid-cols-2 gap-3 mb-6">
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
                <p className="text-[11px] text-slate-400 uppercase font-semibold">Total Invoiced</p>
                <p className="text-base font-bold text-slate-900 mt-1">{formatCurrency(selectedSummary.totalInvoicedInPaisa)}</p>
              </div>
              <div className="p-3.5 bg-emerald-50 rounded-xl border border-emerald-100">
                <p className="text-[11px] text-emerald-700 uppercase font-semibold">Total Paid</p>
                <p className="text-base font-bold text-emerald-700 mt-1">{formatCurrency(selectedSummary.totalPaidInPaisa)}</p>
              </div>
              <div className="p-3.5 bg-amber-50 rounded-xl border border-amber-100">
                <p className="text-[11px] text-amber-700 uppercase font-semibold">Outstanding Dues</p>
                <p className="text-base font-bold text-amber-800 mt-1">{formatCurrency(selectedSummary.outstandingBalanceInPaisa)}</p>
              </div>
              <div className="p-3.5 bg-rose-50 rounded-xl border border-rose-100">
                <p className="text-[11px] text-rose-700 uppercase font-semibold">Overdue Invoices</p>
                <p className="text-base font-bold text-rose-700 mt-1">{selectedSummary.overdueInvoiceCount} invoices</p>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedSummary(null)}
                className="px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-xl hover:bg-slate-800"
              >
                Close Summary
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Customers;
