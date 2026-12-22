// Sky, stars and the beam of light.
function sky() {
  const random = seeded(7);
  const stars = Array.from({ length: 110 }, () => {
    const x = random() * f.w;
    const y = random() * (f.horizon - 40);
    // Fewer and fainter behind the words.
    const behindWords = x < 820 && y > 90;
    const size = 0.6 + random() * random() * 1.8;
    const light = (behindWords ? 0.12 : 0.3) + random() * (behindWords ? 0.2 : 0.6);
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${size.toFixed(2)}" opacity="${light.toFixed(2)}"/>`;
  }).join('');
  const sparkles = [[0.55, 0.09, 9], [0.705, 0.22, 7], [0.955, 0.12, 11]]
    .map(([x, y, r]) => `<path transform="translate(${x * f.w} ${y * f.h})"
      d="M0 ${-r}Q0 0 ${r} 0Q0 0 0 ${r}Q0 0 ${-r} 0Q0 0 0 ${-r}Z"/>`)
    .join('');
  return `<rect width="${f.w}" height="${f.h}" fill="url(#night)"/><g fill="var(--star)">${stars}${sparkles}</g>`;
}

// The beam lights the name and stops above the sentence, so no edge crosses the words.
function beam() {
  const y = f.lamp;
  return `<path d="M${f.x} ${y}L-40 ${y - 150}V${y + 108}Z" fill="url(#beam)"/>
  <path d="M${f.x} ${y}L-40 ${y - 92}V${y + 52}Z" fill="url(#beam)" opacity="0.6"/>
  <path d="M${f.x} ${y}L${f.w + 40} ${y - 42}V${y + 54}Z" fill="url(#beam)"/>`;
}
