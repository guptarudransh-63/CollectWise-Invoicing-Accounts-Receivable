export const formatCurrency = (amountInMinor = 0, currency = 'INR') => {
  const major = (Number(amountInMinor) || 0) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: currency || 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(major);
};

export const formatDate = (dateString) => {
  if (!dateString) return '-';
  const date = new Date(dateString);
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
};

export const getStatusBadgeClass = (status) => {
  switch (status) {
    case 'PAID':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 ring-emerald-600/20';
    case 'PARTIALLY_PAID':
      return 'bg-amber-50 text-amber-700 border-amber-200 ring-amber-600/20';
    case 'OVERDUE':
      return 'bg-rose-50 text-rose-700 border-rose-200 ring-rose-600/20';
    case 'ISSUED':
      return 'bg-blue-50 text-blue-700 border-blue-200 ring-blue-600/20';
    case 'DRAFT':
      return 'bg-slate-50 text-slate-600 border-slate-200 ring-slate-500/20';
    case 'VOID':
      return 'bg-neutral-100 text-neutral-500 border-neutral-300 ring-neutral-400/20';
    default:
      return 'bg-slate-50 text-slate-600 border-slate-200';
  }
};
