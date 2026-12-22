// The cliff and the keeper's house: the home the light watches over.
function headland() {
  const { x, base, shore, w } = f;
  const tall = shore - base;
  // Points are [sideways from the tower, fraction of the cliff height below its top].
  const at = (points) => points.map(([dx, t]) => `${x + dx} ${(base + tall * t).toFixed(1)}`).join('L');
  return `<path fill="var(--rock)" d="M${at([[-336, 1.02], [-318, 0.82], [-292, 0.6], [-262, 0.46], [-238, 0.06],
    [-180, -0.02], [-60, 0.02], [-34, -0.02], [40, -0.02], [84, 0.08], [128, 0.04], [w - x + 4, 0.14],
    [w - x + 4, 1.1], [104, 1.02], [62, 1.12], [18, 0.98], [-46, 1.08], [-90, 0.97], [-154, 1.11],
    [-204, 0.99], [-262, 1.09]])}Z"/>
  <path fill="var(--rock-shade)" d="M${at([[-262, 0.46], [-214, 0.5], [-190, 0.9], [-204, 0.99], [-262, 1.09],
    [-292, 0.9]])}Z M${at([[-116, 0.3], [-52, 0.18], [-18, 0.82], [-46, 1.08], [-90, 0.97], [-132, 0.66]])}Z
    M${at([[62, 0.2], [128, 0.04], [w - x + 4, 0.34], [w - x + 4, 1.1], [104, 1.02], [88, 0.66]])}Z"/>
  <path fill="var(--rock-dark)" d="M${at([[-214, 0.5], [-160, 0.64], [-190, 0.9]])}Z
    M${at([[-52, 0.18], [12, 0.5], [-18, 0.82]])}Z M${at([[88, 0.66], [112, 0.46], [142, 1.04]])}Z
    M${at([[-374, 1.04], [-362, 0.86], [-346, 0.8], [-334, 1.05]])}Z
    M${at([[-132, 1.12], [-118, 0.94], [-100, 0.9], [-84, 1.1]])}Z"/>
  <path fill="var(--grass)" d="M${at([[-238, 0.06], [-180, -0.02], [-60, 0.02], [-34, -0.02], [40, -0.02],
    [84, 0.08], [128, 0.04], [w - x + 4, 0.14], [w - x + 4, 0.26], [128, 0.16], [80, 0.22], [30, 0.1],
    [-40, 0.14], [-110, 0.12], [-176, 0.16], [-232, 0.14]])}Z"/>
  <path fill="var(--tower-shade)" opacity="0.6" d="${[[-392, 14, 46], [-330, 8, 74], [-236, 16, 62],
    [-168, 9, 40], [-106, 15, 84], [8, 9, 66], [92, 14, 70]]
    .map(([dx, dy, long]) => sliver(x + dx, shore + dy - 4, long, 3))
    .join('')}"/>`;
}

function house() {
  const pane = (px) => `<path fill="var(--lamp)" d="M${px}-40h20v22h-20Z"/>
    <path d="M${px + 10}-40v22M${px}-29h20" stroke="var(--iron)" stroke-width="2"/>`;
  return `<g transform="translate(${f.x - 150} ${f.base + 1}) scale(${f.s})">
    <path fill="var(--iron)" d="M22-92h14v34H22Z"/>
    <path fill="var(--tower)" d="M-52 0V-54L-6-86L40-54V0Z"/>
    <path fill="var(--tower-shade)" d="M40-54H66V0H40Z"/>
    <path fill="var(--band)" d="M-62-50L-6-92L48-54L40-46L-6-80L-54-42Z"/>
    <path fill="var(--band-shade)" d="M-6-92L48-54H76L22-92Z"/>
    ${pane(-38)}${pane(6)}
    <path fill="var(--lamp)" opacity="0.5" d="M48-34h11v14H48Z"/>
  </g>`;
}
