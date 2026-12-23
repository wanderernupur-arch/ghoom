// content.js: the words and figures the ride shows. Each is in 02_research/facts.md with its source, and the page lists the sources.
// Heights are the stations' own boards (feet turned into metres); distances are from New Jalpaiguri.
export const STATIONS = [
  { key: 'njp', code: 'NJP', name: 'New Jalpaiguri', alt: 114, km: 0, board: 'MSL 113.625 M', fact: 'The line reached down to here in April 1964. Its first stretch, from Siliguri to Kurseong, opened on 23 August 1880.' },
  { key: 'sukna', code: 'SUK', name: 'Sukna', alt: 162, km: 17, board: 'ALTITUDE 533 FT', fact: 'The dry site. Wild elephants once blocked the line here, and the driver had to put back into Sukna and wait.' },
  { key: 'tindharia', code: 'TIN', name: 'Tindharia', alt: 860, km: 37, board: 'ALTITUDE 2822 FT', fact: 'The three ridges. Boys once took lunch orders on the train, then jumped off and ran up the hillside to place them.' },
  { key: 'kurseong', code: 'KUR', name: 'Kurseong', alt: 1483, km: 57, board: 'ALTITUDE 4864 FT', fact: 'The place of white orchids. Above the station the line runs through the bazaar, past the fronts of shops and market stalls.' },
  { key: 'ghum', code: 'GHM', name: 'Ghum', alt: 2258, km: 81, board: 'ALTITUDE 7407 FT', fact: 'The railway’s own board here calls it the highest railway station in India. The name is said to mean the bend of the hill.' },
  { key: 'darjeeling', code: 'DAR', name: 'Darjeeling', alt: 2076, km: 88, board: 'ALTITUDE 6812 FT', fact: 'The place of the dorje, the mystic thunderbolt. The line opened to here on 4 July 1881.' },
];
// what the card says between stations. from and to are filled in from the route.
export const PLACES = [
  { key: 'forest', lab: 'Beside the line', name: 'The sal forest', fact: 'Sal and toon forest from Sukna up. At about 900 metres the sal stops.' },
  { key: 'loop', lab: 'On the line', name: 'The loop', fact: 'The line circles a spur and crosses over itself on a bridge. The railway has three loops; this model keeps two.' },
  { key: 'reverse', lab: 'On the line', name: 'The reverse', fact: 'Forward into a dead end, back up a second leg, forward again higher up. The railway does this six times.' },
  { key: 'tea', lab: 'Beside the line', name: 'Tea', fact: 'Tea came to these hills in 1841. The first plantations were at Kurseong and Darjeeling, in 1856.' },
  { key: 'cedar', lab: 'Beside the line', name: 'Cryptomeria', fact: 'Planted near Ghum from 1869. A 1907 gazetteer said they looked like the wooden trees in a child’s box of toys.' },
  { key: 'batasia', lab: 'On the line', name: 'Batasia Loop', fact: 'The windy site. Built in 1919 to ease the gradient. The memorial is to Gorkha soldiers. Beyond it, on a clear day, Kanchenjunga.' },
];
// what a place card can open: a photograph taken there, with where its camera stood in the model and where its train stood,
// and the stretch of line that lays out straight. The eye, the lens and the lengths are the model's; the photograph is the railway's.
export const LOOKS = {
  loop: {
    then: { year: '1880s', src: 'img/then/loop-1880s.jpg', thumb: 'img/then/loop-1880s-thumb.jpg', asp: 1.6708,
      alt: 'A photograph from the 1880s. A short train stands on a curve above a stone bridge. A second line passes under the bridge and away to the right.',
      name: 'The loop below Tindharia',
      line: 'In 1882 the railway built four loops and four reverses on this stretch, to ease slopes its first engines could not manage.',
      credit: 'Photograph attributed to Samuel Bourne, 1881 to 1890. Rijksmuseum, Amsterdam.', href: 'https://hdl.handle.net/10934/RM0001.COLLECT.250677',
      eye: [20, 18, -614], aim: [-11, 13, -576], fov: 38, ap: 6, pose: 740 },
    unfold: { act: 'Unfold the loop', name: 'A loop is a ramp, wound up.', line: 'The line goes round once and crosses over itself on a bridge. It leaves the same spot higher than it came.',
      foot: 'The model’s own loop. Heights are drawn three times over.', back: 'Wind it back',
      leg: 0, from: 540, to: 800, eye: [36, 150, -654], aim: [-16, 9, -592], fov: 34 },
  },
  forest: {
    then: { year: '1890s', src: 'img/then/forest-1896.jpg', thumb: 'img/then/forest-1896-thumb.jpg', asp: 1.3223,
      alt: 'A photograph printed in 1896. Rails run straight through tall forest. A small engine stands on them in the distance, steam rising into the trees, with men beside it.',
      name: 'Through the forest, near Sukna',
      line: 'The railway printed this view in its guide of 1896, which says the jungle here “grows denser and denser”.',
      credit: 'Photograph by Fred. Ahrle, from the railway’s guide of 1896. Stanford University Libraries.', href: 'https://archive.org/details/darjeelinghimal00unkngoog',
      eye: [-6.35, 5.12, -497.35], aim: [-17.3, 7.1, -467.4], fov: 44, ap: 5, pose: 482, open: 9, rest: .34 },
  },
  // a reverse is three legs: the stretch runs along each in the order the train does, and folds back at the two dead ends
  reverse: {
    then: { year: '1903', when: '1903', src: 'img/then/reverse-1903.jpg', thumb: 'img/then/reverse-1903-thumb.jpg', asp: 1.0745,
      alt: 'A photograph of 1903, taken from above. Three lines of track fan out down a hillside. A small engine stands on the middle one, facing the camera, with wagons behind it. A man stands by a trolley on the nearest line.',
      name: 'A reverse, from above',
      line: 'Sold as a stereo card in 1903, titled “Four reverses on steep mountain railway up to Darjeeling”. It does not say which reverse this is.',
      credit: 'Underwood & Underwood, 1903. Library of Congress.', href: 'https://www.loc.gov/pictures/item/2020681465/',
      eye: [113.7, 52.5, -814], aim: [101.5, 26.5, -736], fov: 33, ap: 5, pose: 1108.84 + 126, grip: .82, rest: .42 },
    unfold: { act: 'Unfold the reverse', name: 'A reverse is a ramp, folded.', line: 'The train runs into a dead end, backs up the hillside on a slant, stops again and goes on forward, higher than before.',
      foot: 'The model’s own reverse. Heights are drawn three times over.', back: 'Fold it back', la: 'stop, and back up', lb: 'stop, and forward', fig: 'back',
      legs: [[0, 940, 1108.84], [1, 0, 228.4], [2, 0, 168]], swing: 1, hold: true,
      eye: [-9, 219, -759], aim: [103, 24, -759], fov: 50, eyeS: [105, 345, -930], aimS: [105, 24, -744] },
  },
  batasia: {
    unfold: { act: 'Unfold the loop', name: 'A longer line is a gentler one.', line: 'A history of the district written in 1922 puts the slope between Ghum and Darjeeling at as much as 1 in 16, allowing for the curves. This loop, built in 1919, was to ease it to 1 in 22½.',
      foot: 'The model’s own loop. Heights are drawn three times over.', back: 'Wind it back',
      leg: 2, from: 1353, to: 1612, eye: [122, 210, -1955], aim: [82, 60, -1885], fov: 34 },
  },
};
// the wedge of ground each photograph's camera looks over, from where it stood toward what it looked at. Nothing tall is planted in it.
const WEDGE = Object.values(LOOKS).filter(L => L.then).map(L => { const e = L.then.eye, a = L.then.aim, dx = a[0] - e[0], dz = a[2] - e[2], l = Math.hypot(dx, dz), half = Math.atan(Math.tan(L.then.fov * Math.PI / 360) * L.then.asp) + .09; return { x: e[0], z: e[2], fx: dx / l, fz: dz / l, cos: Math.cos(half), d: L.then.open || 54 }; });
export const inLookView = (x, z) => WEDGE.some(c => { const vx = x - c.x, vz = z - c.z, dd = Math.hypot(vx, vz); return dd < 7 || (dd < c.d && (vx * c.fx + vz * c.fz) / dd > c.cos); });
export const TIMETABLE = 'The daily train takes about seven and a half hours.';
// real height and distance for any point of the model, read between the stations either side of it
export function makeScale(R) {
  // a station stands level: its height holds for the length of its platform
  const pts = STATIONS.flatMap(s => { const g = R.marks[s.key].g; return [{ g: g - 18, alt: s.alt, km: s.km }, { g: g + 18, alt: s.alt, km: s.km }]; });
  const read = (g, k) => { if (g <= pts[0].g) return pts[0][k]; for (let i = 1; i < pts.length; i++) if (g <= pts[i].g) { const a = pts[i - 1], b = pts[i]; return a[k] + (b[k] - a[k]) * (g - a.g) / (b.g - a.g); } return pts[pts.length - 1][k]; };
  return { alt: g => read(g, 'alt'), km: g => read(g, 'km'), top: Math.max(...STATIONS.map(s => s.alt)), pts };
}
// the stretch of line each place card belongs to
export function placeSpans(R) { const sec = n => R.secs.find(s => s.name === n); const L = R.loops;
  const span = { forest: [sec('forest').g0 + 124, sec('forest').g1 - 4], loop: [L.loop.g0 - 30, L.loop.g1 + 50], reverse: [R.marks.sw1.g - 70, R.base[2] + 70], tea: [sec('tea').g0 + 40, sec('tea').g0 + 280], cedar: [sec('cedar').g0 + 60, sec('cedar').g0 + 290], batasia: [L.batasia.g0 - 50, L.batasia.g1 + 30] };
  return PLACES.map(p => ({ ...p, g0: span[p.key][0], g1: span[p.key][1] })); }
