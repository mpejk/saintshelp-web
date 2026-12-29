// Croatian questions as people really type them, most of them very short. Each must be recognised as the situation it is, and open with a passage.
import test from "node:test";
import assert from "node:assert/strict";
import { engine } from "../site/engine.mjs";

const e = engine("hr");
test("short Croatian questions reach the right situation", async () => {
  for (const [q, id] of [
    ["Da li je bitno ici spavati ranije", /bed early/], ["Postoji li Bog?", /God really exist/], ["Zašto patimo?", /let me suffer/], ["Moram li ići na misu?", /Mass every Sunday/], ["Kako se moli?", /how to pray/],
    ["Ne mogu zatrudnjeti", /have children/], ["Lako planem", /short temper/], ["Sama sam", /visits me/], ["Umrla mi je baka", /grandmother died/], ["Kako oprostiti?", /forgive someone/], ["Ne mogu spavati od briga", /awake/],
    ["Umoran sam i ne mogu više", /burnt out/], ["Svađam se s mužem", /argue/], ["Lijen sam", /lazy/], ["Voli li me Bog?", /God love me/],
  ]) {
    const r = await e.search(q); assert(r.ids.length, `${q}: nothing found`); assert.match(r.like[0]?.id || "", id, q);
  }
});
test("Croatian questions the books cannot answer get an honest empty result", async () => {
  for (const q of ["koliko je sati", "recept za palačinke", "glavni grad Italije", "tko je predsjednik vlade", "Kako napraviti pizzu?"]) assert.equal((await e.search(q)).ids.length, 0, q);
});
test("everyday questions with nothing special in them are answered too", async () => {
  for (const q of ["Što da radim danas", "sto da radim danas", "Što da radim", "Što je danas važno", "Pomozi mi", "Trebam savjet", "Utješi me", "Imao sam loš dan", "Hvala", "Nada", "Odakle početi", "Kako da se promijenim"]) { const r = await e.search(q); assert(r.ids.length >= 3 && !r.far, q); }
});
test("a misspelled Croatian question is read rightly", async () => {
  for (const [q, right] of [["Kako oprostii", "Kako oprostiti"], ["strah od smrtti", "strah od smrti"], ["kako se molti", "kako se moliti"], ["nemogu spavati", "ne mogu spavati"], ["neznam sto da radim", "ne znam sto da radim"], ["Što da radm danas", "Što da radim danas"], ["tjeskboa", "tjeskoba"], ["zašto patmio", "zašto patimo"]]) {
    const r = await e.search(q); assert.equal(r.read, right); assert(r.ids.length, q);
  }
});
test("a Croatian question written rightly, with or without its marks, is left as it is", () => {
  for (const q of ["Kako oprostiti onome tko me povrijedio?", "sto da radim danas", "Zasto me prijatelji ne razumiju", "imam tjeskobu zbog posla", "smijem li gledati Netflix", "idem u teretanu", "andjeo cuvar", "Sveti Augustin o prijateljstvu", "moj sin igra igrice", "how to forgive"]) assert.equal(e.read(q), q);
});
test("a question about a saint opens that saint's own book", async () => {
  for (const [q, book] of [["Tko je bio Marko Križevčanin", /krizevcanin/], ["Sveti Franjo i siromaštvo", /franje-asisk|miomirisni/], ["Sveti Franjo Ksaverski u Indiji", /ksaver/], ["Robert Bellarmin i poniznost", /bellarmin/], ["Tko je sveta Bernardica", /bernardic/], ["Tko je bio sveti Vlaho", /vlaho/], ["Tko su bili Ćiril i Metod", /ciril|koledar|zivoti|solunsk|krista-4/], ["Sveti Franjo Saleški o strpljivosti", /filotea/]]) {
    const r = await e.search(q); assert(r.ids.length, `${q}: nothing found`); assert.match(e.bookOf(r.ids[0]).slug, book, q);
  }
});
