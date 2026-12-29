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
