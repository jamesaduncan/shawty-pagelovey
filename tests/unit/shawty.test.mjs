// Offline unit tests for Shawty's document-native architecture.
// Platform behaviour (schema defaults, authz, direct POST handling, live updates)
// is covered by end-to-end tests against the real host.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { parseHTML } from "linkedom";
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

function userLinksPath(user) {
  return `/data/links/${user}.html`;
}

const open = (code) => site.request({ method: "GET", path: `/s/${code}` });

function ensureUserPage(user) {
  const path = userLinksPath(user);
  try {
    site.doc(path);
    return;
  } catch {
    // page does not exist yet
  }
  site.put(
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>links</title></head><body><ul id="links" class="links" itemscope itemtype="urn:LinkList"></ul></body></html>`,
    path,
  );
}

// Simulate the authz rule: a signed-in user may only DELETE their own LongURL items.
function del(auth, code) {
  const user = auth?.username ?? auth?.sub;
  if (!user) return { status: 401 };
  if (!/^[A-Za-z0-9_-]{3,32}$/.test(code)) return { status: 400 };
  const id = `l-${code}`;
  const el = site.items(TYPE).find((i) => i.code === code);
  if (!el || el.owner !== user) return { status: 404 };
  site.del(userLinksPath(user), `#${id}`);
  return { status: 204 };
}

function realItems() {
  return site.items(TYPE).filter((i) => i.owner === alice.username || i.owner === bob.username);
}

function itemHtml({ code, url, owner, created }) {
  const doc = parseHTML("").document;
  const li = doc.createElement("li");
  li.id = `l-${code}`;
  li.setAttribute("itemprop", "link");
  li.setAttribute("itemscope", "");
  li.setAttribute("itemtype", TYPE);
  for (const [prop, value] of [["code", code], ["url", url], ["owner", owner], ["created", created]]) {
    const meta = doc.createElement("meta");
    meta.setAttribute("itemprop", prop);
    meta.setAttribute("content", value);
    li.appendChild(meta);
  }
  return li;
}

function create(code, url, owner, created = "2026-01-01T00:00:00.000Z") {
  ensureUserPage(owner);
  site.post(itemHtml({ code, url, owner, created }), userLinksPath(owner), "#links", "prepend");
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

test("unknown or malformed codes get the HTML 404 page", async () => {
  for (const code of ["nope123", "x", "../etc"]) {
    const res = await open(code);
    assert.equal(res.status, 404);
    assert.match(res.body, /Link not found/);
    assert.match(res.headers["Content-Type"], /text\/html/);
  }
});

test("redirect refuses a stored non-http URL (defense in depth)", async () => {
  const owner = "x";
  ensureUserPage(owner);
  site.post(
    itemHtml({ code: "evil", url: "javascript:alert(1)", owner, created: "1" }),
    userLinksPath(owner), "#links"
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
