/* mulberry32 with readable state, so Undo can restore the random stream */
export function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.int = n => Math.floor(f() * n);
  f.pick = list => list[f.int(list.length)];
  f.shuffle = list => { for (let i = list.length - 1; i > 0; i--) { const j = f.int(i + 1); [list[i], list[j]] = [list[j], list[i]]; } return list; };
  f.get = () => a; f.set = v => { a = v >>> 0; };
  return f;
}
