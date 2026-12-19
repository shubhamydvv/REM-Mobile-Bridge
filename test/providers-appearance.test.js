const test = require("node:test");
const assert = require("node:assert/strict");
const {
  appearanceDefaults,
  normalizeAppearance,
  normalizeTheme,
  themes,
} = require("../app/providers");

test("normalizeAppearance uses vibrant defaults when unset or invalid", () => {
  assert.deepEqual(normalizeAppearance(), appearanceDefaults);
  assert.deepEqual(
    normalizeAppearance({
      bgBrightness: "bad",
      bgSaturation: NaN,
      bgContrast: null,
      customAccent: "red",
    }),
    appearanceDefaults,
  );
});

test("normalizeAppearance clamps brightness, saturation, contrast and validates hex colors", () => {
  assert.deepEqual(
    normalizeAppearance({
      bgBrightness: 300,
      bgSaturation: 20,
      bgContrast: 132.4,
      customAccent: " #FF6A00 ",
    }),
    {
      bgBrightness: 200,
      bgSaturation: 80,
      bgContrast: 132,
      customAccent: "#ff6a00",
    },
  );
  assert.equal(
    normalizeAppearance({ customAccent: "#12345" }).customAccent,
    "",
  );
});

test("all seven character and normal themes normalize cleanly", () => {
  assert.deepEqual(themes, [
    "normal",
    "naruto",
    "sasuke",
    "itachi",
    "hinata",
    "kakashi",
    "sakura",
  ]);
  for (const name of themes) {
    assert.equal(normalizeTheme(name.toUpperCase()), name);
  }
  assert.equal(normalizeTheme("bw"), "normal");
  assert.equal(normalizeTheme("monochrome"), "normal");
});
