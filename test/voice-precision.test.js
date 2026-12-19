const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { isLoud } = require("../app/speech");
const { local, withoutCommandPrefix } = require("../app/commands");
const { google, router } = require("../app/gemini-wire");
const { Gemini } = require("../app/gemini");
const { alignWindowsPointer } = require("../app/input-guard");
const { Guard } = require("../app/controls/guard");
const { Access } = require("../app/controls/platform");

function pcmBlock(amplitude, bytes = 640) {
  const buf = Buffer.alloc(bytes);
  for (let i = 0; i < buf.length; i += 2) buf.writeInt16LE(amplitude, i);
  return buf;
}

test("isLoud ignores ambient noise below threshold and detects clear speech", () => {
  assert.equal(isLoud(pcmBlock(260)), false);
  assert.equal(isLoud(pcmBlock(700)), true);
});

test("voice command routing handles REM/RAM aliases, natural launchers, and avoids non-app collisions", () => {
  assert.equal(
    withoutCommandPrefix("Hey Ram open calculator"),
    "open calculator",
  );
  assert.equal(
    withoutCommandPrefix("Okay R.E.M., would you scroll down"),
    "scroll down",
  );
  assert.deepEqual(local("Hey Ram open calculator", "en", "win32"), {
    action: "open",
    text: "calculator",
  });
  assert.deepEqual(local("Okay REM launch Chrome", "en", "win32"), {
    action: "open",
    text: "chrome",
  });
  assert.deepEqual(local("start VS Code", "en", "win32"), {
    action: "open",
    text: "vscode",
  });
  assert.equal(local("start typing hello", "en", "win32"), undefined);
  assert.equal(local("start a 5 minute timer", "en", "win32"), undefined);
});

test("Gemini Live and OpenRouter configs use balanced VAD timing and UI control precision guidance", () => {
  const gSetup = google("key", "gemini-4-live", "").setup();
  assert.deepEqual(
    gSetup.setup.realtimeInputConfig.automaticActivityDetection,
    {
      silenceDurationMs: 450,
      prefixPaddingMs: 300,
    },
  );
  assert.match(
    gSetup.setup.systemInstruction.parts[0].text,
    /exact listed \[x, y\] center/,
  );

  const rSetup = router("sk-or-test", "google/gemini-3.8-live", "").setup();
  assert.deepEqual(rSetup.session.audio.input.turn_detection, {
    type: "server_vad",
    silence_duration_ms: 450,
    prefix_padding_ms: 300,
  });
});

test("Gemini runs prepare before arm on turn begin so residual focus is released cleanly", () => {
  const order = [];
  const bot = new Gemini("google-test", {
    provider: "gemini",
    model: "gemini-4-live",
    prepare: () => order.push("prepare"),
    arm: () => order.push("arm"),
    status() {},
    done() {},
    error() {},
    cancel() {},
    frame: async () => "data:image/jpeg;base64,AA==",
    act: async () => "Executed",
  });
  bot.begin();
  clearTimeout(bot.timer);
  assert.deepEqual(order, ["prepare", "arm"]);
});

test("Gemini Live silently reconnects idle sessions with a resumption handle up to the cap", async (t) => {
  const sockets = [];
  class FakeSocket extends EventEmitter {
    readyState = 1;
    sent = [];
    constructor() {
      super();
      sockets.push(this);
    }
    send(msg) {
      this.sent.push(JSON.parse(msg));
    }
    close() {
      this.readyState = 3;
    }
  }
  const errors = [];
  const bot = new Gemini(
    "google-test",
    {
      provider: "gemini",
      model: "gemini-4-live",
      arm() {},
      cancel() {},
      status() {},
      done() {},
      error: (m) => errors.push(m),
      frame: async () => "data:image/jpeg;base64,AA==",
      act: async () => "Executed",
    },
    FakeSocket,
  );
  t.after(() => bot.close());
  const ready = bot.voiceReady();
  sockets[0].emit("open");
  sockets[0].emit(
    "message",
    Buffer.from(JSON.stringify({ setupComplete: {} })),
  );
  await ready;
  bot.streaming = true;
  bot.handle = "res-1";
  sockets[0].emit("close", 1006);
  assert.equal(sockets.length, 2);
  assert.deepEqual(errors, []);
  sockets[1].emit("open");
  assert.equal(sockets[1].sent[0].setup.sessionResumption.handle, "res-1");
});

test("alignWindowsPointer accepts exact physical roundtrip under 1.25x DPI scaling", () => {
  const target = { x: 101, y: 101 };
  const moves = [];
  const screen = {
    dipToScreenPoint: ({ x, y }) => ({
      x: Math.round(x * 1.25),
      y: Math.round(y * 1.25),
    }),
    screenToDipPoint: ({ x, y }) => ({
      x: Math.floor(x / 1.25),
      y: Math.floor(y / 1.25),
    }),
    getCursorScreenPoint: () => ({ x: 100, y: 100 }),
  };
  assert.doesNotThrow(() =>
    alignWindowsPointer(
      target,
      { x: 100, y: 100 },
      screen,
      (p) => moves.push(p),
      "standard",
    ),
  );
  assert.deepEqual(moves, []);
});

test("unreviewed clicks allow animated video previews when reviewMode is never", async () => {
  const frames = ["before", "hover-playing", "playing-next"];
  const guard = new Guard({
    bounds: () => ({ x: 0, y: 0, width: 1200, height: 800 }),
    access: new Access({ snapshot: () => null, matches: () => true }, 50),
    read: async () => frames.shift() || "playing-next",
    patchMatches: (a, b) => a === b,
    approve: async () => true,
    showLabel() {},
    delay: async () => {},
    reviewMode: () => "never",
  });
  await guard.observe("before");
  const step = { action: "click", x: 300, y: 400 };
  const res = await guard.before(step, async () => {});
  assert.equal(res.reviewed, false);
  await assert.doesNotReject(() => guard.recheck(res, step));
});

test("Gemini returns recoverable action errors to the model without dropping live voice", async (t) => {
  const sockets = [];
  class FakeSocket extends EventEmitter {
    readyState = 1;
    sent = [];
    constructor() {
      super();
      sockets.push(this);
    }
    send(msg) {
      this.sent.push(JSON.parse(msg));
    }
    close() {
      this.readyState = 3;
    }
  }
  const errors = [];
  const bot = new Gemini(
    "google-test",
    {
      provider: "gemini",
      model: "gemini-4-live",
      arm() {},
      cancel() {},
      status() {},
      done() {},
      error: (m) => errors.push(m),
      frame: async () => "data:image/jpeg;base64,AA==",
      act: async () => {
        throw Error("spawn chrome.exe ENOENT");
      },
    },
    FakeSocket,
  );
  t.after(() => bot.close());
  const ready = bot.voiceReady();
  sockets[0].emit("open");
  sockets[0].emit(
    "message",
    Buffer.from(JSON.stringify({ setupComplete: {} })),
  );
  await ready;
  await bot.ask("open youtube");
  await bot.receive({
    calls: [
      {
        id: "c1",
        name: "desktop",
        args: { steps: [{ action: "open", text: "chrome" }] },
      },
    ],
  });
  assert.deepEqual(errors, []);
  assert.equal(sockets[0].readyState, 1);
  assert.match(
    sockets[0].sent.at(-1).toolResponse.functionResponses[0].response.output,
    /Action failed: spawn chrome\.exe ENOENT/,
  );
});
