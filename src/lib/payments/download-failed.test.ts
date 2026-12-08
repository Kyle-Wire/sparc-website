import { test } from "node:test";
import assert from "node:assert/strict";
import { downloadFailedAlert, downloadFailedPage } from "./download-failed";

test("a failed download shows a page with who to write to, not JSON", () => {
  const html = downloadFailedPage();
  assert.match(html, /^<!doctype html>/);
  assert.match(html, /could not be opened/);
  assert.match(html, /mailto:hello@sparclabs\.co/);
  assert.match(html, /href="\/account\/reports"/);
  assert.ok(!html.includes('{"error"'));
});

test("the ops alert names the order and the file, once per order per window", () => {
  const a = downloadFailedAlert("0b6f1c9e-0000-4000-8000-000000000001", "house-report-v1.0.pdf", "Object not found");
  assert.equal(a.key, "download-failed:0b6f1c9e-0000-4000-8000-000000000001");
  assert.deepEqual(a.lines.slice(0, 3), ["Order: 0b6f1c9e-0000-4000-8000-000000000001", "File: house-report-v1.0.pdf", "Storage said: Object not found"]);
  assert.match(String(downloadFailedAlert("o", "house-report-v1.0.pdf", undefined).lines[2]), /no link came back/);
  assert.ok(String(downloadFailedAlert("o", "f", "x".repeat(900)).lines[2]).length < 230);
});
