export function formatPrice(price: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(price);
}

export function formatDuration(durationMinutes: number) {
  const h = Math.floor(durationMinutes / 60);
  const m = durationMinutes % 60;
  return `${h}h ${m}m`;
}

export function formatStops(stopsCount: number) {
  if (stopsCount === 0) return 'Non-stop';
  if (stopsCount === 1) return '1 stop';
  return `${stopsCount} stops`;
}
