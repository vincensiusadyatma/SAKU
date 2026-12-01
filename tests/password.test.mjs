import assert from "node:assert/strict";
import { test } from "node:test";
import { hashPassword, verifyPassword } from "../src/lib/password.ts";

test("password hashing", async () => {
  const stored = await hashPassword("rahasia-123");
  assert.ok(!stored.includes("rahasia-123"));
  assert.notEqual(stored, await hashPassword("rahasia-123"));
  assert.equal(await verifyPassword("rahasia-123", stored), true);
  assert.equal(await verifyPassword("salah-123", stored), false);
  assert.equal(await verifyPassword("rahasia-123", "rusak"), false);
});
