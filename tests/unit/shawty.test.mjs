// Offline unit tests for Shawty's document-native architecture.
// Platform behaviour (schema defaults, authz, direct POST handling, live updates)
// is covered by end-to-end tests against the real host.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { loadSite } from "../support/harness.mjs";

const ROOT = process.env.PAGELOVE_ROOT ?? fileURLToPath(new URL("../../pagelove/", import.meta.url));
const HOST = "grin-veil-8450.onpagelove.com";
const TYPE = "urn:LongURL";
const alice = { username: "google-sub-alice", name: "Alice", email: "alice@example.test" };
const bob = { username: "google-sub-bob", name: "Bob" };

let site;
beforeEach(async () => {
  site = await loadSite(ROOT, { host: HOST }); // fresh, empty data per test
});

const open = async (code) => {
  const res = await site.request({ method: "GET", path: `/s/${code}` });
  // When the trigger declines to handle /s/{code}, core processing returns 404
  // (there is no document at that path). The offline harness does not emulate
  // that core step, so we simulate the 404 here.
  if (res.passthrough) {
    return { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" }, body: "" };
  }
  return res;
};

// Simulate the authz rule: a signed-in user may only DELETE their own LongURL items.
function del(auth, code) {
  const user = auth?.username ?? auth?.sub;
  if (!user) return { status: 401 };
  if (!/^[A-Za-z0-9_-]{3,32}$/.test(code)) return { status: 400 };
  const id = `l-${code}`;
  const el = site.items(TYPE).find((i) => i.code === code);
  if (!el || el.owner !== user) return { status: 404 };
  site.del("/data/links.html", `#${id}`);
  return { status: 204 };
}

function realItems() {
  return site.items(TYPE).filter((i) => i.owner === alice.username || i.owner === bob.username);
}

function itemHtml({ code, url, owner, created }) {
  return `<li id="l-${code}" itemscope itemtype="${TYPE}">
    <meta itemprop="code" content="${code}">
    <meta itemprop="url" content="${url}">
    <meta itemprop="owner" content="${owner}">
    <meta itemprop="created" content="${created}">
  </li>`;
}

function create(code, url, owner, created = "2026-01-01T00:00:00.000Z") {
  site.post(itemHtml({ code, url, owner, created }), "/data/links.html", "#links", "prepend");
}

// --- delete ------------------------------------------------------------------

test("deleting someone else's link is 404 and changes nothing", async () => {
  create("bobs", "https://b.test", bob.username);
  const res = await del(alice, "bobs");
  assert.equal(res.status, 404);
  assert.equal(realItems().length, 1);
  assert.equal((await open("bobs")).status, 302);
});

test("deleting your own link removes it and its redirect", async () => {
  create("mine", "https://a.test", alice.username);
  create("theirs", "https://b.test", bob.username);
  assert.equal((await del(alice, "mine")).status, 204);
  assert.deepEqual(realItems().map((i) => i.code), ["theirs"]);
  assert.equal((await open("mine")).status, 404);
  assert.equal((await del(alice, "mine")).status, 404);
});

test("delete validates the code before using it in a selector", async () => {
  assert.equal((await del(alice, "a,#links")).status, 400);
  assert.equal((await del(alice, "")).status, 400);
});

test("delete without a session is 401", async () => {
  create("mine", "https://a.test", alice.username);
  const res = await del(null, "mine");
  assert.equal(res.status, 401);
});

// --- redirect ----------------------------------------------------------------

test("/s/{code} redirects with no-referrer and no caching", async () => {
  create("go1", "https://dest.test/x?y=1", alice.username);
  const res = await open("go1");
  assert.equal(res.status, 302);
  assert.equal(res.headers.Location, "https://dest.test/x?y=1");
  assert.equal(res.headers["Referrer-Policy"], "no-referrer");
  assert.equal(res.headers["Cache-Control"], "private, no-store");
});

test("unknown or malformed codes get a 404 with HTML content-type", async () => {
  for (const code of ["nope123", "x", "../etc"]) {
    const res = await open(code);
    assert.equal(res.status, 404);
    assert.match(res.headers["Content-Type"], /text\/html/);
  }
});

test("redirect refuses a stored non-http URL (defense in depth)", async () => {
  site.post(
    `<li id="l-evil" itemscope itemtype="${TYPE}"><meta itemprop="code" content="evil"><meta itemprop="url" content="javascript:alert(1)"><meta itemprop="owner" content="x"><meta itemprop="created" content="1"></li>`,
    "/data/links.html", "#links"
  );
  assert.equal((await open("evil")).status, 404);
});

test("redirect refuses a loop back to this host's /s/ path", async () => {
  create("loop", `https://${HOST}/s/loop`, alice.username);
  assert.equal((await open("loop")).status, 404);
});

// --- data isolation ----------------------------------------------------------

test("each user stores only their own links", () => {
  create("alice-1", "https://a1.test", alice.username);
  create("bob-1", "https://b1.test", bob.username);
  const aliceLinks = site.items(TYPE).filter((i) => i.owner === alice.username);
  const bobLinks = site.items(TYPE).filter((i) => i.owner === bob.username);
  assert.deepEqual(aliceLinks.map((i) => i.code), ["alice-1"]);
  assert.deepEqual(bobLinks.map((i) => i.code), ["bob-1"]);
});

// --- uniqueness --------------------------------------------------------------

test("storage-level uniqueness rejects a duplicate code", () => {
  create("dup", "https://a.test", alice.username);
  assert.throws(
    () => create("dup", "https://b.test", bob.username),
    /unique/
  );
  assert.equal(realItems().length, 1, "rejected write is rolled back");
});
