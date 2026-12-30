// The list of questions shows each one properly written, in the words of the one who asked.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { Speller, title, tongue } from "../site/src/spelling.js";

const s = Object.fromEntries(["hr", "en"].map((l) => [l, new Speller(fs.readFileSync(new URL(`../site/words/${l}.txt`, import.meta.url), "utf8"), l)]));
const all = (first, list) => { for (const [typed, right] of list) assert.equal(title(typed, s, first), right); };
test("a Croatian question gets its letters, capitals and question mark", () => all("hr", [
  ["Sti da jedem za rucak?", "Što da jedem za ručak?"], ["kako se ponasati za stolom", "Kako se ponašati za stolom?"], ["zasto bog dopusta patnju", "Zašto Bog dopušta patnju?"],
  ["vise ne vjerujem", "Više ne vjerujem"], ["kako reci ne", "Kako reći ne?"], ["reci mi nesto o svetom josipu", "Reci mi nešto o svetom Josipu"], ["KAKO SE MOLITI", "Kako se moliti?"], ["žena me ostavila", "Žena me ostavila"]]));
test("an English question too", () => all("en", [
  ["what shuld i eat for lunch", "What should I eat for lunch?"], ["i dont beleive in god anymore", "I don’t believe in God anymore"], ["who is st francis", "Who is St Francis?"], ["is it a sin to work on sunday", "Is it a sin to work on Sunday?"],
  ["my husband is ill", "My husband is ill"], ["What did Padre Pio say?", "What did Padre Pio say?"], ["sto da radim", "Što da radim?"]]));
test("what was typed so on purpose keeps its words", () => assert.equal(title("kako se zove rucakk", s, "hr", true), "Kako se zove rucakk?"));
test("each question belongs to the history of its own language", () => {
  for (const books of ["hr", "en"]) {
    for (const q of ["sto da radim danas", "Kako oprostiti?", "zasto bog dopusta patnju", "Žena me ostavila", "Kako se moliti", "sta je grijeh"]) assert.equal(tongue(q, s, books), "hr", `${q} (${books})`);
    for (const q of ["how to forgve", "What is sin?", "who is st francis", "is it a sin to work on sunday", "I am sad", "my son is ill"]) assert.equal(tongue(q, s, books), "en", `${q} (${books})`);
    for (const q of ["Padre Pio", "Don Bosco", "Fatima", "Maria Goretti", "123"]) assert.equal(tongue(q, s, books), books, `${q} (${books})`);      // could be either: the language of the books
  }
});
