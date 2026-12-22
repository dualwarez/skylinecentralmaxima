import { expect, it } from "vitest";
import { BUILT_IN_FAQS, FAQ_TOPICS, indexFaqs, mergeFaqs, searchFaqs } from "@/crm/faq";

const index = indexFaqs(BUILT_IN_FAQS);
const top = (query: string, count = 1) => searchFaqs(index, query).results.slice(0, count).map(item => item.key);

it("has unique keys and an answer in every topic", () => {
  expect(new Set(BUILT_IN_FAQS.map(item => item.key)).size).toBe(BUILT_IN_FAQS.length);
  for (const topic of FAQ_TOPICS) expect(BUILT_IN_FAQS.some(item => item.topic === topic)).toBe(true);
});

it.each([
  ["price", "price-all"], ["kitne ka hai", "price-all"], ["daam kya hai", "price-all"], ["kab milega", "possession"], ["kahan hai", "where"], ["1 bhk price", "price-1bhk"], ["2bhk ka rate", "price-2bhk"], ["1rk kitne ka", "price-1rk"],
  ["posesion kab milega", "possession"], ["possesion", "possession"], ["chabi kab milegi", "possession"], ["parkng", "parking"], ["gaadi ki jagah", "parking"], ["maintanance", "maintenance"],
  ["rera numbr", "rera-no"], ["skool", "school"], ["hospitl", "hospital"], ["metro", "metro"], ["railway station", "station"], ["airprt", "airport"], ["lon milega", "loan"], ["emi kitni", "emi"],
  ["gst", "gst"], ["swiming pool", "pool"], ["jim", "gym"], ["address", "where"], ["bilder kaun hai", "builder"], ["pani", "water"], ["bahut mehnga hai", "expensive"], ["dukan", "shops"], ["3 bhk", "3bhk"], ["stamp duti", "stamp-duty"], ["lotus urban", "rival-1"],
])("finds the answer for %s", (query, key) => { expect(top(query, 2)).toContain(key); });

it("always offers a guess, and says when it is only a guess", () => {
  for (const query of ["xqzw", "kya", "zzz 999", "?", "helicopter"]) if (/[a-z0-9]/.test(query)) expect(searchFaqs(index, query).results.length).toBeGreaterThan(0);
  expect(searchFaqs(index, "xqzw").sure).toBe(false);
  expect(searchFaqs(index, "possession").sure).toBe(true);
});

it("puts the office's own answer in place of the built-in one", () => {
  const merged = mergeFaqs([{ id: "1", key: "rera-no", topic: "Project", question: "What is the RERA number?", answer: "P123", keywords: "" }, { id: "2", key: null, topic: "Booking", question: "Do you have a cafe?", answer: "Yes", keywords: "coffee" }]);
  expect(merged.find(item => item.key === "rera-no")).toMatchObject({ answer: "P123", status: "on_file" });
  expect(merged).toHaveLength(BUILT_IN_FAQS.length + 1);
  expect(searchFaqs(indexFaqs(merged), "coffee").results[0]!.answer).toBe("Yes");
});
