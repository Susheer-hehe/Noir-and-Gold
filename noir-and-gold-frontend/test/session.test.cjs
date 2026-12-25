const test = require("node:test");
const assert = require("node:assert/strict");
const { buildSync } = require("esbuild");

function loadClient() {
  const { text } = buildSync({
    entryPoints: ["src/api.js"], bundle: true, format: "cjs", write: false,
  }).outputFiles[0];
  const mod = { exports: {} };
  new Function("module", "exports", text)(mod, mod.exports);
  return mod.exports;
}

test("a tab can reload its account, retry offline, sign out and expire", async (t) => {
  const data = new Map();
  global.sessionStorage = {
    getItem: key => data.get(key),
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  };
  t.after(() => delete global.sessionStorage);
  const first = loadClient();
  assert.equal(first.readSession(), "");
  first.saveSession("fixture");
  const reload = loadClient();
  const api = reload.createClient(reload.readSession(), () => reload.saveSession(""));
  const request = t.mock.method(global, "fetch", async () => {
    throw Error("offline");
  });
  await assert.rejects(api("auth/me"));
  assert.equal(reload.readSession(), "fixture");
  request.mock.mockImplementation(async () =>
    Response.json({ success: true, data: { role: "admin" } }));
  assert.equal((await api("auth/me")).role, "admin");
  const [url, options] = request.mock.calls[1].arguments;
  assert.equal(url, "/api/auth/me");
  assert.equal(options.headers.Authorization, "Bearer fixture");
  request.mock.mockImplementation(async () => Response.json({}, { status: 401 }));
  await assert.rejects(api("auth/me"));
  assert.equal(reload.readSession(), "");
  reload.saveSession("new-session");
  reload.saveSession("");
  assert.equal(loadClient().readSession(), "");
});
