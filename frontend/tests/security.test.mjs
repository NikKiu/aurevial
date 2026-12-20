import assert from "node:assert/strict";
import { test } from "node:test";

import {
  getSafeApiBaseUrl,
  getSafeExternalUrl,
  getSafeImageUrl,
  isValidNewsId,
  safeDecodeTicker,
  validateTickerInput,
} from "../src/lib/security.ts";

test("getSafeExternalUrl allows only http/https without credentials or control chars", () => {
  assert.equal(
    getSafeExternalUrl("https://finance.yahoo.com/news/test"),
    "https://finance.yahoo.com/news/test"
  );
  assert.equal(getSafeExternalUrl("http://example.com/a"), "http://example.com/a");

  const blocked = [
    "javascript:alert(1)",
    "  javascript:alert(1)",
    "JAVASCRIPT:alert(1)",
    "data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==",
    "vbscript:msgbox(1)",
    "http:alert(1)",
    "//evil.com/a",
    "https://example.com/\r\ninjected",
    "https://user:pass@example.com/path",
    "",
    null,
    undefined,
  ];
  for (const url of blocked) {
    assert.equal(getSafeExternalUrl(url), null, `Expected blocked URL: ${String(url)}`);
  }
});

test("validateTickerInput accepts valid symbols and rejects injection/traversal/overflow", () => {
  for (const valid of ["AAPL", "sap.de", "^GDAXI", "BRK-B", "BTC-USD", "  nvda "]) {
    const res = validateTickerInput(valid);
    assert.equal(res.valid, true, `Expected valid ticker: ${valid}`);
  }

  for (const invalid of ["", "   ", "../etc/passwd", "..", ".AAPL", "AAPL;id", "<script>", "A".repeat(16)]) {
    const res = validateTickerInput(invalid);
    assert.equal(res.valid, false, `Expected invalid ticker: ${invalid}`);
  }
});

test("safeDecodeTicker handles malformed percent-encoding without throwing", () => {
  assert.equal(safeDecodeTicker("%E0%A4%A"), "%E0%A4%A");
  assert.equal(safeDecodeTicker("sap.de"), "SAP.DE");
});

test("getSafeApiBaseUrl rejects unsafe schemes and strips trailing slash", () => {
  assert.equal(
    getSafeApiBaseUrl("https://full-stack-stocks-and-news.onrender.com///"),
    "https://full-stack-stocks-and-news.onrender.com"
  );
  assert.equal(
    getSafeApiBaseUrl("https://example-space.hf.space/"),
    "https://example-space.hf.space"
  );
  assert.equal(getSafeApiBaseUrl("javascript:alert(1)"), "http://localhost:7860");
  assert.equal(getSafeApiBaseUrl(undefined), "http://localhost:7860");
});

test("getSafeImageUrl allows only https URLs without credentials", () => {
  assert.equal(getSafeImageUrl("https://s.yimg.com/test.jpg"), "https://s.yimg.com/test.jpg");
  assert.equal(getSafeImageUrl("http://example.com/test.jpg"), null);
  assert.equal(getSafeImageUrl("javascript:alert(1)"), null);
  assert.equal(getSafeImageUrl("data:image/png;base64,abc"), null);
  assert.equal(getSafeImageUrl("https://user:pass@example.com/a.jpg"), null);
  assert.equal(getSafeImageUrl(null), null);
});

test("isValidNewsId allows slugs and rejects traversal or special chars", () => {
  assert.equal(isValidNewsId("ecb-rate-decision-12ab34cd"), true);
  assert.equal(isValidNewsId("a"), false);
  assert.equal(isValidNewsId("BAD_ID!"), false);
  assert.equal(isValidNewsId("../etc/passwd"), false);
  assert.equal(isValidNewsId("a".repeat(97)), false);
});
