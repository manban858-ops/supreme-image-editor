/* Barcode: the lines on packages, tickets and library books. */
plugin({
  name: 'Barcode',
  version: '1.0',
  author: 'Supreme',
  about: 'Makes barcodes: EAN-13 and UPC-A for products, Code 128 for any text. The check digit is worked out for you.',
  icon: 'barcode'
});

generator({
  name: 'Barcode',
  size: { width: 760, height: 400 },
  controls: {
    kind: { label: 'Kind', options: [['ean', 'EAN-13 (products)'], ['upc', 'UPC-A (products, USA)'], ['128', 'Code 128 (any text)']], start: 'ean' },
    digits: { label: 'Number', text: '590123412345', when: { kind: ['ean', 'upc'] }, tip: 'EAN-13 has 12 digits and a check digit, UPC-A has 11 and a check digit' },
    text: { label: 'Text', text: 'SUPREME-2026', when: { kind: '128' } },
    show: { label: 'Write the text below', on: true },
    dark: { label: 'Lines', color: '#000000' },
    light: { label: 'Background', color: '#ffffff' }
  },
  draw(g, set, info) {
    const code = set.kind === '128' ? code128(set.text || ' ') : ean(set.digits, set.kind === 'upc');
    const quiet = 11, all = code.bits.length + quiet * 2;
    const unit = Math.max(1, Math.floor(info.width * info.scale / all)) / info.scale;
    const x0 = (info.width - unit * code.bits.length) / 2, top = info.height * 0.07;
    const size = set.show ? Math.min(info.height * 0.17, unit * 9.5) : 0, bottom = info.height * 0.93 - size;

    g.fillStyle = set.light;
    g.fillRect(0, 0, info.width, info.height);
    g.fillStyle = set.dark;
    for (let i = 0; i < code.bits.length; i++) {
      if (code.bits[i] === '1') g.fillRect(x0 + i * unit, top, unit, bottom - top + (code.long && code.long(i) ? size * 0.55 : 0));
    }
    if (!set.show) return;
    g.font = `${size}px "Courier New", monospace`;
    g.textBaseline = 'top';
    g.textAlign = 'center';
    for (const t of code.words) {
      // letters spread evenly over their part of the code
      const step = (t.to - t.from) / t.text.length;
      [...t.text].forEach((c, i) => g.fillText(c, x0 + unit * (t.from + step * (i + 0.5)), bottom + size * 0.08));
    }
  }
});

function ean(text, upc) {
  const want = upc ? 11 : 12;
  let d = String(text).replace(/\D/g, '');
  if (d.length !== want && d.length !== want + 1) throw new Error(`Type ${want} digits (the last one is added), or all ${want + 1}`);
  const typed = d[want], n = (upc ? '0' : '') + d.slice(0, want);
  const check = String((10 - [...n].reduce((s, c, i) => s + c * (i % 2 ? 3 : 1), 0) % 10) % 10);
  if (typed && typed !== check) throw new Error(`The last digit has to be ${check}`);
  const all = n + check;
  const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
  const flip = (s) => [...s].map((c) => (c === '1' ? '0' : '1')).join(''), back = (s) => [...s].reverse().join('');
  // the first digit isn't drawn: it is hidden in how the next six are written
  const how = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'][all[0]];
  let bits = '101';
  for (let i = 1; i <= 6; i++) bits += how[i - 1] === 'L' ? L[all[i]] : back(flip(L[all[i]]));
  bits += '01010';
  for (let i = 7; i <= 12; i++) bits += flip(L[all[i]]);
  bits += '101';
  const guard = (i) => i < 3 || (i > 44 && i < 50) || i > 91;
  if (upc) return { bits, long: (i) => guard(i) || i < 10 || i > 84, words: [{ text: all[1], from: -9, to: -2 }, { text: all.slice(2, 7), from: 11, to: 45 }, { text: all.slice(7, 12), from: 50, to: 84 }, { text: all[12], from: 97, to: 104 }] };
  return { bits, long: guard, words: [{ text: all[0], from: -9, to: -2 }, { text: all.slice(1, 7), from: 3, to: 45 }, { text: all.slice(7), from: 50, to: 92 }] };
}

function code128(text) {
  // the widths of bar, gap, bar, gap, bar, gap for each of the 107 signs
  const W = '212222222122222221121223121322131222122213122312132212221213221312231212112232122132122231113222123122123221223211221132221231213212223112312131311222321122321221312212322112322211212123212321232121111323131123131321112313132113132311211313231113231311112133112331132131113123113321133121313121211331231131213113213311213131311123311321331121312113312311332111314111221411431111111224111422121124121421141122141221112214112412122114122411142112142211241211221114413111241112134111111242121142121241114212124112124211411212421112421211212141214121412121111143111341131141114113114311411113411311113141114131311141411131211412211214211232'.match(/.{6}/g).concat('2331112');
  for (const c of text) if (c < ' ' || c > '~') throw new Error(`Code 128 can’t hold “${c}”. Use English letters, digits and signs`);
  // digits in pairs take half the room
  const values = [];
  if (/^\d{4,}$/.test(text) && text.length % 2 === 0) {
    values.push(105);
    for (let i = 0; i < text.length; i += 2) values.push(+text.slice(i, i + 2));
  } else {
    values.push(104);
    for (const c of text) values.push(c.charCodeAt(0) - 32);
  }
  values.push(values.reduce((s, v, i) => s + v * (i || 1), 0) % 103, 106);
  let bits = '';
  for (const v of values) [...W[v]].forEach((w, i) => { bits += (i % 2 ? '0' : '1').repeat(+w); });
  return { bits, words: [{ text, from: 6, to: bits.length - 6 }] };
}
