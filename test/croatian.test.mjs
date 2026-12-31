// Croatian words: the spellings of 1750 to 1930, the ikavian books and a visitor without č, ć, š, ž must all meet.
import test from "node:test";
import assert from "node:assert/strict";
import { terms } from "../site/src/croatian.js";

const one = (w) => terms(w).join(" ");
test("old and new spellings, dialects and endings become one search word", () => {
  for (const s of ["ljubav ljubavi ljubavlju ljubavju", "vjera věra věru", "smrt smèrt smèrti", "svjetlost světlost", "svijet svět světa", "kršćanin kèrstjanin krstjanin", "srce sèrce sèrcem", "grijeh grěh grěhah", "crkva cèrkva cèrkvi", "grijeh grieh grih griech grijesi grijeha grihe griehom", "djeca dica dieca djece djeci", "vjera vira viera vjeru virom", "strpljivost strpljiv ustrpljivost strpljenje ustrpljenje",
    "radost radosti radošću", "milost milosti milošću", "žalost žalosti žalošću", "bolest bolesti bolešću bolescu", "smrt smrti smrću", "riječ rieč rič riječi", "zapovijed zapovied zapovid zapovijedi", "djevica divica dievica", "svijet sviet svit", "tijelo tielo tilo", "čistoća cistoca čistoće", "sreća srieća srića sreće"]) {
    const l = s.split(" "); for (const w of l) assert.equal(one(w), one(l[0]), `${w} and ${l[0]}`); assert(one(l[0]), s);
  }
});
test("different words stay apart", () => {
  for (const [a, b] of [["radost", "raditi"], ["milost", "mio"], ["svijet", "svet"], ["linija", "lijen"], ["pisan", "pas"], ["duh", "duša"], ["post", "posto"], ["smrt", "smrad"], ["bolest", "bol"], ["Židovima", "zidovima"]]) assert.notEqual(one(a), one(b), `${a} and ${b}`);
});
test("small words are left out, in every spelling", () => { for (const w of ["čovjek", "čovik", "nije", "što", "sto", "koji"]) assert.equal(one(w), "", w); });
