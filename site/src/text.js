// Words → search terms. The build and the browser both use this file, so they always agree.

const STOP = new Set(("a about above after again all also am an and any are as at be because been before being but by can cannot could did do does doing down each else " +
  "even ever for from get got had has have having he her here hers herself him himself his how i if in into is it its itself just let like may me might more most much must my myself no nor not " +
  "now of off on once only or other our ours ourselves out over own really s same shall she should so some such t than that the thee their theirs them themselves then there these they thine this " +
  "those thou though through thus thy thyself to too unto up upon us very was we were what when where which while who whom whose why will with would yea yet you your yours yourself yourselves ye hath " +
  "hast doth dost art wilt shalt o oh st saint saints say says said tell want need feel feeling im ive dont cant one thing things something go going am make keep someone people way").split(" "));

export function stem(w) {
  // The part before an ending is captured, not looked behind at: Safari before 16.4 cannot read (?<=…).
  w = w.replace(/(..)our(?=s|ed|ing|er|able|ful|less|ite|$)/, "$1or").replace(/(...)is(?=e$|ed$|es$|ing$|ation)/, "$1iz");
  const cut = (re, to = "") => { if (re.test(w)) { w = w.replace(re, "$1" + to); return true; } return false; };
  cut(/(...)ies$/, "y") || cut(/(..)ied$/, "y") || cut(/(..)sses$/, "ss") || cut(/(..(?:ch|sh|x|z))es$/) || cut(/(..[^su])s$/);
  if (cut(/(...)iness(?:es)?$/, "y") || cut(/(....)ness$/) || cut(/(....)fully?$/) || cut(/(...)ily$/, "y") || cut(/(....)ly$/)) { /* done */ }
  else if (/[aeiouy].*(?:ing|ed|eth|edst)$/.test(w.slice(0, 40)) && w.length > 5) {
    w = w.replace(/(?:ing|edst|ed|eth)$/, "").replace(/([bdgmnprt])\1$/, "$1");
  }
  cut(/(...)i$/, "y"); cut(/(...)e$/);
  return w;
}

export const rawWords = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’']s\b/g, "").replace(/[’']/g, "").match(/[a-z]{2,}/g) || [];
export const terms = (s) => rawWords(s).filter((w) => !STOP.has(w)).map(stem).filter((w) => w.length > 1);
export const isStop = (w) => STOP.has(w);

export const SHARDS = 256;
export function shardOf(term) {
  let h = 2166136261;
  for (let i = 0; i < term.length; i++) { h ^= term.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) % SHARDS;
}
