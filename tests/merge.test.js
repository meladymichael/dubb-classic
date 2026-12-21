const test = require("node:test"), assert = require("node:assert");
const merge = require("../js/live/merge.js");
const row = (...a) => { const r = Array(18).fill(null); a.forEach(([i, v]) => r[i] = v); return r; };
test("a score on one phone and blank on the other always survives", () => {
  assert.deepStrictEqual(merge(row([0, 4]), row([1, 5]), 10, 20), row([0, 4], [1, 5]));
  assert.deepStrictEqual(merge(row([1, 5]), row([0, 4]), 20, 10), row([0, 4], [1, 5]));
});
test("a real disagreement goes to the most recent edit", () => {
  assert.strictEqual(merge(row([0, 4]), row([0, 6]), 10, 20)[0], 6);
  assert.strictEqual(merge(row([0, 4]), row([0, 6]), 20, 10)[0], 4);
});
test("handles missing arrays", () => {
  assert.deepStrictEqual(merge(null, row([2, 3]), 0, 5), row([2, 3]));
  assert.deepStrictEqual(merge(row([2, 3]), null, 5, 0), row([2, 3]));
});
test("a cleared score (0) beats an older copy of the score, and a newer score beats an older clear", () => {
  assert.strictEqual(merge(row([0, 0]), row([0, 4]), 20, 10)[0], 0);
  assert.strictEqual(merge(row([0, 4]), row([0, 0]), 10, 20)[0], 0);
  assert.strictEqual(merge(row([0, 0]), row([0, 4]), 10, 20)[0], 4);
  assert.strictEqual(merge(row([0, 0]), row([1, 5]), 10, 20)[0], 0);
});
