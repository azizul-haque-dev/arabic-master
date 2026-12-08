import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { convertBanglaPronunciation } from "./convert-bangla-pronunciation";

describe("convertBanglaPronunciation", () => {
  it("converts the longer syllables before remaining স characters", () => {
    assert.equal(
      convertBanglaPronunciation("সা সি সে সসা"),
      "ছা ছি ছে ছছা",
    );
  });

  it("converts every occurrence and preserves other text", () => {
    assert.equal(
      convertBanglaPronunciation("সাবাস, সি-সে! দাম কত?"),
      "ছাবাছ, ছি-ছে! দাম কত?",
    );
  });

  it("leaves text without স unchanged and handles empty input", () => {
    assert.equal(convertBanglaPronunciation("আরবি উচ্চারণ"), "আরবি উচ্চারণ");
    assert.equal(convertBanglaPronunciation(""), "");
  });
});
