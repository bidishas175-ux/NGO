// Display helpers: Indian digit grouping and short dates.

export function inr(value, places = 0) {
  const n = Number(value || 0);
  const neg = n < 0;
  const [whole, frac] = Math.abs(n).toFixed(places).split('.');
  let head = whole.slice(0, -3);
  const tail = whole.slice(-3);
  const groups = [];
  while (head.length > 2) {
    groups.unshift(head.slice(-2));
    head = head.slice(0, -2);
  }
  if (head) groups.unshift(head);
  return (neg ? '-' : '') + (groups.length ? `${groups.join(',')},${tail}` : tail) + (frac ? `.${frac}` : '');
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "2026-11-20" or "2026-11-20 14:05:00"
function parts(s) {
  const [d, t] = String(s || '').split(' ');
  const [y, m, day] = d.split('-').map(Number);
  return { y, m, day, t: t || '' };
}

export function dmy(s) {
  if (!s) return '';
  const p = parts(s);
  return `${String(p.day).padStart(2, '0')} ${MONTHS[p.m - 1]} ${p.y}`;
}

export function dm(s) {
  if (!s) return '';
  const p = parts(s);
  return `${String(p.day).padStart(2, '0')} ${MONTHS[p.m - 1]}`;
}

export function dmTime(s) {
  const p = parts(s);
  return `${dm(s)}, ${p.t.slice(0, 5)}`;
}

export function monthLabel(ym) {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTHS[m - 1]} ${String(y).slice(2)}`;
}

export function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// whole days from today to an ISO date (negative when it has passed)
export function daysFrom(iso) {
  const [y, m, d] = String(iso || '').slice(0, 10).split('-').map(Number);
  if (!y) return 0;
  const t = new Date();
  const a = Date.UTC(t.getFullYear(), t.getMonth(), t.getDate());
  return Math.round((Date.UTC(y, m - 1, d) - a) / 86400000);
}

// "Rupees One Thousand Five Hundred only", Indian grouping (lakh, crore), as printed on receipts
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve',
  'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function upto99(n) {
  return n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ' ' + ONES[n % 10] : ''}`;
}

function upto999(n) {
  const h = Math.floor(n / 100);
  const r = n % 100;
  return [h ? `${ONES[h]} Hundred` : '', r ? upto99(r) : ''].filter(Boolean).join(' ');
}

export function inWords(value) {
  let n = Math.floor(Number(value || 0));
  const paise = Math.round((Number(value || 0) - n) * 100);
  if (n === 0 && !paise) return 'Rupees Zero only';
  const parts = [];
  for (const [size, name] of [[10000000, 'Crore'], [100000, 'Lakh'], [1000, 'Thousand']]) {
    if (n >= size) {
      parts.push(`${upto999(Math.floor(n / size))} ${name}`);
      n %= size;
    }
  }
  if (n) parts.push(upto999(n));
  return `Rupees ${parts.join(' ')}${paise ? ` and ${upto99(paise)} Paise` : ''} only`;
}
