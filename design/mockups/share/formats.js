// One scene, two crops. x/base: foot of the tower; s: its size; horizon and shore: where water starts.
const FORMATS = {
  share: { w: 1200, h: 630, x: 1050, base: 440, s: 0.95, horizon: 500, shore: 566, top: 56, demo: true },
  cover: { w: 1280, h: 520, x: 1122, base: 390, s: 0.88, horizon: 424, shore: 478, top: 40, demo: false },
};
const format = new URLSearchParams(location.search).get('format') === 'cover' ? 'cover' : 'share';
const f = FORMATS[format];
// The lamp sits 280 tower units above the foot.
f.lamp = f.base - 280 * f.s;

// Same numbers on every run, so a new capture only changes when the drawing changes.
function seeded(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}
