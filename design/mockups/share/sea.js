// Far coast, water, a passing boat and the reflections of every light.
function coast() {
  const h = f.horizon;
  const lights = [[70, 9], [92, 6], [176, 17], [300, 8], [318, 12], [455, 5]]
    .map(([x, y]) => `<circle cx="${x}" cy="${h - y}" r="2"/>`)
    .join('');
  return `<path fill="var(--coast)" d="M0 ${h - 30}C40 ${h - 36} 90 ${h - 10} 140 ${h - 24}
    S240 ${h - 30} 290 ${h - 14}S390 ${h - 24} 440 ${h - 9}S560 ${h - 4} 640 ${h}H0Z"/>
    <g fill="var(--lamp)" opacity="0.75">${lights}</g>`;
}

// A stroke of water or light: pointed at both ends, thicker in the middle.
const sliver = (x, y, length, thick) =>
  `M${x.toFixed(1)} ${y.toFixed(1)}q${(length / 2).toFixed(1)} ${-thick} ${length.toFixed(1)} 0` +
  `q${(-length / 2).toFixed(1)} ${thick} ${(-length).toFixed(1)} 0Z`;

function waves() {
  const random = seeded(23);
  let lines = '';
  // Short and dense at the horizon, long and sparse close by.
  for (let y = f.horizon + 7, gap = 8; y < f.h; y += gap, gap *= 1.14) {
    for (let x = random() * 90; x < f.w; x += 60 + random() * 150) {
      const length = (14 + random() * 44) * (gap / 8);
      lines += sliver(x, y + (random() - 0.5) * 6, length, gap * 0.2);
    }
  }
  return `<path d="${lines}" fill="var(--wave)" opacity="0.45"/>`;
}

// Broken light under a source: it wobbles, thins out and fades as it comes closer.
function reflection(x, from, width, seed) {
  const random = seeded(seed);
  let strokes = '';
  for (let y = from, i = 0; y < f.h - 3; y += 5 + random() * 5, i += 1) {
    const length = width * (0.25 + random() * 0.85);
    const left = x - length / 2 + (random() - 0.5) * width * 0.45;
    const light = Math.max(0.12, 0.85 - i * 0.08);
    strokes += `<path d="${sliver(left, y, length, 2.2 + random() * 1.6)}" opacity="${light.toFixed(2)}"/>`;
  }
  return `<g fill="var(--lamp)">${strokes}</g>`;
}

function boat(x, y) {
  return `<g transform="translate(${x} ${y})"><path fill="var(--iron)" d="M-34 0H34L22 12H-24Z"/>
    <path fill="var(--tower-shade)" d="M-2-52V-5H-28ZM3-44L24-5H3Z"/>
    <circle cy="-56" r="2.5" fill="var(--lamp)"/></g>`;
}

function sea() {
  return `<rect y="${f.horizon}" width="${f.w}" height="${f.h - f.horizon}" fill="url(#water)"/>${waves()}
    ${reflection(176, f.horizon + 6, 16, 3)}${reflection(309, f.horizon + 6, 22, 5)}
    ${boat(format === 'share' ? 640 : 700, f.horizon + 34)}`;
}
