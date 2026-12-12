import { test } from "node:test";
import assert from "node:assert/strict";
import { validateMessage } from "./validation.ts";

test("валидация сообщения", () => {
  assert.equal(validateMessage("1", "2", " Привет! "), "Привет!");
  assert.throws(() => validateMessage("1", "1", "Привет"));
  assert.throws(() => validateMessage("1", "", "Привет"));
  assert.throws(() => validateMessage("1", "2", "  "));
  assert.throws(() => validateMessage("1", "2", "x".repeat(1001)));
  assert.throws(() => validateMessage("1", "2", 123));
  assert.equal(validateMessage("1", "2", "x".repeat(1000)).length, 1000);
});
