export function formatCurrency(amount: number | string, symbol = '₹'): string {
  const n = Number(amount || 0);
  return `${symbol}${n.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function statusBadgeStyle(status: string): string {
  switch (status) {
    case 'COMPLETED':
    case 'approved':
    case 'paid':
    case 'completed':
      return 'bg-emerald-100 text-emerald-900 border-emerald-300';
    case 'PRODUCTION':
    case 'ready':
      return 'bg-forest text-white border-forest';
    case 'PROOF':
    case 'pending_review':
    case 'pending':
      return 'bg-amber-100 text-amber-900 border-amber-300';
    case 'changes_requested':
    case 'failed':
    case 'locked':
      return 'bg-red-100 text-red-900 border-red-300';
    default:
      return 'bg-stone-200 text-stone-800 border-stone-300';
  }
}
