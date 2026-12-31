import test from "node:test";
import assert from "node:assert/strict";
import { labelFile } from "./rules.js";
const opts = { ageLimit: 60, thisYear: 2026 };
test("a complete file inside every rule is clear", () => assert.equal(labelFile({ built: [1988, 2019] }, opts).label, "Clear"));
test("a building exactly on the age limit makes it difficult", () => assert.deepEqual(labelFile({ built: [1966, 2011] }, opts), { label: "Difficult", reasons: ["On a limit"] }));
test("anything still missing or conflicting makes it difficult", () => assert.deepEqual(labelFile({ built: [2010] }, { ...opts, openProblems: ["missing", "conflicting"] }).reasons, ["Missing", "Conflicting"]));
test("an unknown building age makes it difficult", () => assert.equal(labelFile({ built: [undefined] }, opts).label, "Difficult"));
test("no building years at all makes it difficult", () => assert.equal(labelFile({ built: [] }, opts).label, "Difficult"));
