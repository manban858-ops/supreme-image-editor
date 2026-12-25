/* Calendar: a month or a whole year, for any year. */
plugin({
  name: 'Calendar',
  version: '1.0',
  author: 'Supreme',
  about: 'A month or a whole year as a clean calendar page. Put it over a photo and you have next year’s gift.',
  icon: 'calendar-days'
});

const NAMES = {
  en: [['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']],
  es: [['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'], ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá']],
  de: [['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'], ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']],
  fr: [['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'], ['Di', 'Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa']],
  pt: [['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'], ['Do', 'Se', 'Te', 'Qu', 'Qu', 'Se', 'Sá']]
};
const now = new Date();

generator({
  name: 'Calendar',
  size: (set) => (set.what === 'year' ? { width: 1600, height: 1200 } : { width: 1200, height: 900 }),
  controls: {
    what: { label: 'Show', options: [['month', 'One month'], ['year', 'The whole year']], start: 'month' },
    month: { label: 'Month', options: NAMES.en[0].map((n, i) => [String(i), n]), start: String(now.getMonth()), when: { what: 'month' } },
    year: { label: 'Year', min: 1900, max: 2200, start: now.getFullYear() },
    first: { label: 'The week begins on', options: [['0', 'Sunday'], ['1', 'Monday'], ['6', 'Saturday']], start: '0' },
    language: { label: 'Language', options: [['en', 'English'], ['es', 'Español'], ['de', 'Deutsch'], ['fr', 'Français'], ['pt', 'Português']], start: 'en' },
    weeks: { label: 'Week numbers', on: false },
    marks: { label: 'Days to mark', text: '', tip: 'For one month: 14, 24, 25' , when: { what: 'month' } },
    ink: { label: 'Text', color: '#22252e' },
    accent: { label: 'Weekends and marks', color: '#e0455e' },
    paper: { label: 'Background', color: '#ffffff' },
    clear: { label: 'No background', on: false },
    lines: { label: 'Boxes for notes', on: true, when: { what: 'month' } }
  },
  draw(g, set, info) {
    const W = info.width, H = info.height, u = Math.min(W, H) / 100;
    if (!set.clear) { g.fillStyle = set.paper; g.fillRect(0, 0, W, H); }
    const font = (size, weight) => { g.font = `${weight || 400} ${size}px Inter, "Segoe UI", Arial, sans-serif`; };
    const [months, days] = NAMES[set.language];
    if (set.what === 'month') {
      g.fillStyle = set.ink; g.textBaseline = 'middle'; g.textAlign = 'left'; font(u * 8.5, 700); g.fillText(months[+set.month], u * 7, u * 11);
      g.textAlign = 'right'; font(u * 8.5, 300); g.fillText(String(set.year), W - u * 7, u * 11);
      month(g, set, +set.month, { x: u * 7, y: u * 20, w: W - u * 14, h: H - u * 27 }, u * 3.7, font, days, true);
      return;
    }
    g.fillStyle = set.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; font(u * 8, 300); g.fillText(String(set.year), W / 2, u * 8.5);
    const cw = (W - u * 10) / 4, ch = (H - u * 19) / 3;
    for (let m = 0; m < 12; m++) {
      const x = u * 5 + (m % 4) * cw + u * 2, y = u * 15.5 + Math.floor(m / 4) * ch, w = cw - u * 4;
      g.fillStyle = set.accent; g.textAlign = 'left'; font(u * 2.9, 700); g.fillText(months[m], x, y + u * 1.6);
      month(g, set, m, { x, y: y + u * 4.2, w, h: ch - u * 6.4 }, u * 1.75, font, days, false);
    }
  }
});

function month(g, set, m, box, size, font, days, large) {
  const start = new Date(set.year, m, 1), first = +set.first, lead = (start.getDay() - first + 7) % 7, count = new Date(set.year, m + 1, 0).getDate();
  const rows = large ? Math.ceil((lead + count) / 7) : 6, side = set.weeks ? size * 2 : 0, cw = (box.w - side) / 7, head = size * 1.9, ch = (box.h - head) / rows;
  const marked = new Set(large ? (String(set.marks).match(/\d+/g) || []).map(Number) : []);
  g.textBaseline = 'middle'; g.textAlign = 'center';
  for (let i = 0; i < 7; i++) {
    const d = (i + first) % 7;
    g.globalAlpha = d % 6 ? 0.6 : 1; g.fillStyle = d % 6 ? set.ink : set.accent; font(size * 0.86, 600);
    g.fillText(days[d], box.x + side + cw * (i + 0.5), box.y + head * 0.42);
  }
  g.globalAlpha = 1;
  if (large && set.lines) {
    g.strokeStyle = set.ink; g.globalAlpha = 0.22; g.lineWidth = size * 0.05; g.beginPath();
    for (let r = 0; r <= rows; r++) { g.moveTo(box.x + side, box.y + head + r * ch); g.lineTo(box.x + box.w, box.y + head + r * ch); }
    for (let c = 0; c <= 7; c++) { g.moveTo(box.x + side + c * cw, box.y + head); g.lineTo(box.x + side + c * cw, box.y + head + rows * ch); }
    g.stroke(); g.globalAlpha = 1;
  }
  for (let d = 1; d <= count; d++) {
    const i = lead + d - 1, c = i % 7, r = Math.floor(i / 7), wd = (c + first) % 7, boxed = large && set.lines;
    const x = box.x + side + cw * c + (boxed ? size * 0.95 : cw / 2), y = box.y + head + ch * r + (boxed ? size * 0.95 : ch / 2);
    if (marked.has(d)) { g.fillStyle = set.accent; g.beginPath(); g.arc(x, y, size * 0.82, 0, 7); g.fill(); g.fillStyle = '#ffffff'; } else g.fillStyle = wd % 6 ? set.ink : set.accent;
    font(size, marked.has(d) ? 700 : 500); g.fillText(String(d), x, y + size * 0.05);
  }
  if (set.weeks) {
    g.fillStyle = set.ink; g.globalAlpha = 0.42; font(size * 0.7, 500);
    for (let r = 0; r < Math.ceil((lead + count) / 7); r++) g.fillText(String(week(new Date(set.year, m, 1 - lead + r * 7 + (first === 1 ? 0 : first === 0 ? 1 : 2)))), box.x + side * 0.42, box.y + head + ch * r + (large && set.lines ? size * 0.95 : ch / 2));
    g.globalAlpha = 1;
  }
}

// the number of a week as in ISO 8601: week 1 is the one with the first Thursday
function week(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  return Math.ceil(((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
}
