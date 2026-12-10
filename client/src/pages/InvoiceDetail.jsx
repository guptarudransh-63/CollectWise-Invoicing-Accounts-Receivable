import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDate, getStatusBadgeClass } from '../utils/formatters';
import {
  FileText,
  CreditCard,
  Send,
  Ban,
  ArrowLeft,
  CheckCircle,
  AlertCircle,
  RotateCcw,
  Clock
} from 'lucide-react';

const InvoiceDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isOwner } = useAuth();

  const [invoice, setInvoice] = useState(null);
  const [history, setHistory] = useState({ payments: [], auditLogs: [] });
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Payment Recording Modal State
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('BANK_TRANSFER');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');

  // Payment Reversal Modal State
  const [reversalTarget, setReversalTarget] = useState(null);
  const [reversalReason, setReversalReason] = useState('');

  const fetchInvoiceData = async () => {
    try {
      const [invRes, histRes] = await Promise.all([
        api.get(`/invoices/${id}`),
        api.get(`/invoices/${id}/history`)
      ]);

      if (invRes.success) setInvoice(invRes.data);
      if (histRes.success) setHistory(histRes.data);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load invoice');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoiceData();
  }, [id]);

  const handleIssueInvoice = async () => {
    if (!window.confirm('Issue this invoice? It will be allocated a consecutive invoice number and locked.')) return;
    setActionLoading(true);
    setErrorMsg('');
    try {
      const res = await api.post(`/invoices/${id}/issue`);
      if (res.success) {
        setSuccessMsg(`Invoice issued as ${res.data.invoiceNumber}`);
        fetchInvoiceData();
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to issue invoice');
    } finally {
      setActionLoading(false);
    }
  };

  const handleVoidInvoice = async () => {
    const reason = window.prompt('Please enter a reason for voiding this invoice:');
    if (!reason) return;

    setActionLoading(true);
    setErrorMsg('');
    try {
      const res = await api.post(`/invoices/${id}/void`, { reason });
      if (res.success) {
        setSuccessMsg('Invoice has been voided.');
        fetchInvoiceData();
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to void invoice');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    setActionLoading(true);
    setErrorMsg('');

    // Generate unique client idempotency key to prevent double submits
    const idempotencyKey = `pay-${id}-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;

    try {
      const res = await api.post(
        `/invoices/${id}/payments`,
        {
          amount: Number(paymentAmount),
          paymentMethod,
          referenceNumber,
          notes: paymentNotes
        },
        {
          headers: {
            'Idempotency-Key': idempotencyKey
          }
        }
      );

      if (res.success) {
        setShowPaymentModal(false);
        setPaymentAmount('');
        setReferenceNumber('');
        setPaymentNotes('');
        setSuccessMsg(
          res.isIdempotentReplay
            ? 'Idempotency guarantee verified: Payment request replayed safely.'
            : 'Payment recorded and invoice balance updated successfully.'
        );
        fetchInvoiceData();
      }
    } catch (err) {
      setErrorMsg(err.message || 'Payment recording failed');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReversePayment = async (e) => {
    e.preventDefault();
    if (!reversalTarget) return;

    setActionLoading(true);
    setErrorMsg('');
    try {
      const res = await api.post(`/payments/${reversalTarget._id}/reverse`, {
        reason: reversalReason
      });
      if (res.success) {
        setReversalTarget(null);
        setReversalReason('');
        setSuccessMsg('Payment reversed and outstanding balance restored.');
        fetchInvoiceData();
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to reverse payment');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="text-center py-12">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto mb-2" />
        <p className="text-sm text-slate-700">Invoice not found.</p>
        <Link to="/invoices" className="text-xs text-emerald-600 hover:underline mt-2 inline-block">
          Back to Invoices
        </Link>
      </div>
    );
  }

  const canAcceptPayment = ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'].includes(invoice.status) && invoice.outstandingBalanceInPaisa > 0;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Top Nav & Status Bar */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate('/invoices')}
          className="inline-flex items-center space-x-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Invoices</span>
        </button>

        <div className="flex items-center space-x-3">
          {invoice.status === 'DRAFT' && (
            <button
              onClick={handleIssueInvoice}
              disabled={actionLoading}
              className="inline-flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-xl text-xs font-medium transition shadow-sm disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Issue Invoice</span>
            </button>
          )}

          {canAcceptPayment && (
            <button
              onClick={() => {
                setPaymentAmount((invoice.outstandingBalanceInPaisa / 100).toFixed(2));
                setShowPaymentModal(true);
              }}
              className="inline-flex items-center space-x-1.5 bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 rounded-xl text-xs font-medium transition shadow-sm"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Record Payment</span>
            </button>
          )}

          {isOwner && invoice.status !== 'VOID' && invoice.status !== 'PAID' && (
            <button
              onClick={handleVoidInvoice}
              disabled={actionLoading}
              className="inline-flex items-center space-x-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 px-3.5 py-2 rounded-xl text-xs font-medium transition disabled:opacity-50"
            >
              <Ban className="w-3.5 h-3.5" />
              <span>Void Invoice</span>
            </button>
          )}
        </div>
      </div>

      {/* Notifications */}
      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center space-x-2">
          <CheckCircle className="w-4 h-4 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Main Invoice Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8">
        {/* Document Header */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between pb-8 border-b border-slate-100 gap-4">
          <div>
            <div className="flex items-center space-x-3">
              <h2 className="text-2xl font-bold font-mono text-slate-900">
                {invoice.invoiceNumber || 'DRAFT INVOICE'}
              </h2>
              <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${getStatusBadgeClass(invoice.status)}`}>
                {invoice.status.replace(/_/g, ' ')}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">Payment Terms: {invoice.paymentTerms}</p>
          </div>

          <div className="text-right sm:border-l sm:border-slate-100 sm:pl-6">
            <p className="text-xs text-slate-400">Total Outstanding Due</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-0.5">
              {formatCurrency(invoice.outstandingBalanceInPaisa)}
            </p>
            <p className="text-xs text-slate-500 mt-1">Due by {formatDate(invoice.dueDate)}</p>
          </div>
        </div>

        {/* Customer & Dates Meta */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 py-6 border-b border-slate-100 text-xs">
          <div>
            <span className="text-slate-400 block mb-1">Billed To:</span>
            <p className="font-semibold text-slate-900 text-sm">{invoice.customerId?.name}</p>
            <p className="text-slate-600">{invoice.customerId?.companyName}</p>
            <p className="text-slate-500">{invoice.customerId?.email}</p>
          </div>
          <div>
            <span className="text-slate-400 block mb-1">Issue Date:</span>
            <p className="font-medium text-slate-800">{formatDate(invoice.issueDate)}</p>
          </div>
          <div>
            <span className="text-slate-400 block mb-1">Due Date:</span>
            <p className="font-medium text-slate-800">{formatDate(invoice.dueDate)}</p>
          </div>
          <div>
            <span className="text-slate-400 block mb-1">Currency:</span>
            <p className="font-medium text-slate-800">{invoice.currency || 'INR'}</p>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="py-6 border-b border-slate-100">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="border-b border-slate-200 text-slate-400 font-semibold uppercase">
              <tr>
                <th className="py-2.5">Item Description</th>
                <th className="py-2.5 text-center">Qty</th>
                <th className="py-2.5 text-right">Unit Price</th>
                <th className="py-2.5 text-center">Tax %</th>
                <th className="py-2.5 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoice.lineItems?.map((item, idx) => (
                <tr key={idx} className="py-3">
                  <td className="py-3 font-medium text-slate-800">{item.description}</td>
                  <td className="py-3 text-center">{item.quantity}</td>
                  <td className="py-3 text-right">{formatCurrency(item.unitPriceInPaisa)}</td>
                  <td className="py-3 text-center">{item.taxPercent}%</td>
                  <td className="py-3 text-right font-semibold text-slate-900">
                    {formatCurrency(item.lineTotalInPaisa)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Total Calculations Summary */}
        <div className="flex justify-end pt-6">
          <div className="w-72 space-y-2 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal:</span>
              <span>{formatCurrency(invoice.subtotalInPaisa)}</span>
            </div>
            {invoice.discountTotalInPaisa > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Discount:</span>
                <span className="text-emerald-600">-{formatCurrency(invoice.discountTotalInPaisa)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>Taxes:</span>
              <span>{formatCurrency(invoice.taxTotalInPaisa)}</span>
            </div>
            <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
              <span>Invoice Total:</span>
              <span>{formatCurrency(invoice.totalAmountInPaisa)}</span>
            </div>
            <div className="flex justify-between text-xs text-emerald-600 font-semibold">
              <span>Amount Paid:</span>
              <span>{formatCurrency(invoice.amountPaidInPaisa)}</span>
            </div>
            <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
              <span>Remaining Balance:</span>
              <span>{formatCurrency(invoice.outstandingBalanceInPaisa)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Payment History & Reversal Section */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <h3 className="text-base font-semibold text-slate-900 mb-4">Payment Records & History</h3>

        {history.payments?.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">No payments recorded for this invoice.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 border-b border-slate-200 uppercase font-semibold text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Payment #</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Method</th>
                  <th className="px-4 py-2.5">Ref #</th>
                  <th className="px-4 py-2.5">Amount</th>
                  <th className="px-4 py-2.5">Status</th>
                  {isOwner && <th className="px-4 py-2.5 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.payments.map((p) => (
                  <tr key={p._id}>
                    <td className="px-4 py-3 font-mono font-medium text-slate-900">{p.paymentNumber}</td>
                    <td className="px-4 py-3">{formatDate(p.paymentDate)}</td>
                    <td className="px-4 py-3">{p.paymentMethod}</td>
                    <td className="px-4 py-3 font-mono">{p.referenceNumber || '-'}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{formatCurrency(p.amountInPaisa)}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex px-2 py-0.5 rounded text-[11px] font-medium ${
                        p.status === 'CONFIRMED' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700 line-through'
                      }`}>
                        {p.status}
                      </span>
                    </td>
                    {isOwner && (
                      <td className="px-4 py-3 text-right">
                        {p.status === 'CONFIRMED' && (
                          <button
                            onClick={() => setReversalTarget(p)}
                            className="text-xs text-rose-600 hover:text-rose-800 font-medium inline-flex items-center space-x-1"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Reverse</span>
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Immutable Audit Log Trail */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <h3 className="text-base font-semibold text-slate-900 mb-4">Audit Trail & Action History</h3>
        <div className="space-y-3">
          {history.auditLogs?.map((log) => (
            <div key={log._id} className="flex items-center justify-between text-xs py-2 border-b border-slate-100 last:border-none">
              <div>
                <span className="font-semibold text-slate-900">{log.action.replace(/_/g, ' ')}</span>
                <span className="text-slate-400 mx-1">by</span>
                <span className="text-slate-700 font-medium">{log.actorName}</span>
              </div>
              <span className="text-slate-400">{formatDate(log.createdAt)}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Record Payment Modal */}
      {showPaymentModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <h3 className="text-base font-semibold text-slate-900 mb-2">Record Customer Payment</h3>
            <p className="text-xs text-slate-500 mb-4">
              Enter received payment details. Requests are idempotent and atomically reconciled.
            </p>

            <form onSubmit={handleRecordPayment} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Payment Amount (₹) - Max {formatCurrency(invoice.outstandingBalanceInPaisa)}
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  max={(invoice.outstandingBalanceInPaisa / 100).toFixed(2)}
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Payment Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-700 focus:outline-none focus:border-emerald-500"
                >
                  <option value="BANK_TRANSFER">Bank Transfer (NEFT/IMPS)</option>
                  <option value="UPI">UPI</option>
                  <option value="CASH">Cash</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="CARD">Debit / Credit Card</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Reference / UTR Number</label>
                <input
                  type="text"
                  placeholder="e.g. UTR-9988224"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                <textarea
                  rows="2"
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                  placeholder="Optional notes..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                ></textarea>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-xl text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white transition disabled:opacity-50"
                >
                  {actionLoading ? 'Recording...' : 'Confirm & Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reverse Payment Modal */}
      {reversalTarget && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <h3 className="text-base font-semibold text-rose-600 mb-2">Reverse Payment Record</h3>
            <p className="text-xs text-slate-500 mb-4">
              Reversing payment {reversalTarget.paymentNumber} ({formatCurrency(reversalTarget.amountInPaisa)}) will restore the invoice's outstanding balance. This action cannot be undone.
            </p>

            <form onSubmit={handleReversePayment} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Reason for Reversal <span className="text-rose-500">*</span>
                </label>
                <textarea
                  required
                  rows="3"
                  value={reversalReason}
                  onChange={(e) => setReversalReason(e.target.value)}
                  placeholder="Explain why this payment is being reversed..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-rose-500"
                ></textarea>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setReversalTarget(null)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-xl text-xs font-medium bg-rose-600 hover:bg-rose-700 text-white transition disabled:opacity-50"
                >
                  {actionLoading ? 'Reversing...' : 'Authorize Reversal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default InvoiceDetail;
