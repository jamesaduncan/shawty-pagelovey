# Shawty

**Long links, made shawty.** A link shortener built on [Pagelove](https://pagelove.com).
Sign in with Google, shorten a URL (with an optional custom code), and manage your
own list of links. Anyone with a short link can follow it.

Live at <https://grin-veil-8450.onpagelove.com>.

## Features

- Google sign-in (OIDC). Only signed-in users can create links.
- Random codes without look-alike characters, or custom codes (`3–32` letters,
  numbers, `-` and `_`).
- A private, per-user list of your links, with copy and delete buttons.
- Public redirects at `/s/{code}` (`302`, `Referrer-Policy: no-referrer`), and a
  friendly 404 page for unknown or deleted codes.
- Long URLs supported (up to 32,768 characters). Only `http(s)` URLs are
  accepted, and links back to Shawty's own `/s/` paths are refused to prevent
  loops.
- Links never expire. They work until you delete them.

## How it works

Pagelove apps are HTML documents. There is no separate backend server:

```
/                  server-rendered app page (declarative Liquid + Sessel)
/assets/*          stylesheet and a tiny progressive-enhancement script
/s/{code}          public redirect             (trigger)
/data/links.html   private storage, one <li> microdata item per link
/system/*.html     authorization rules, schema, triggers (private)
```

- **Access** (`pagelove/system/authz.html`): the host denies unmatched GETs,
  so only the app shell, assets and `/s/*` are public. Signed-in users may
  append new `urn:LongURL` items to `#links` in `/data/links.html`. Nothing
  allows direct access to `/system`.
- **Data model** (`pagelove/system/schema.html`): a `LongURL` has `code`
  (`unique`, `@key`), `url`, `owner` and `created`. Dynamic defaults fill in
  `owner` from the session, `created` from the clock, and generate a unique
  short `code` when one isn't supplied. Pagelove enforces uniqueness on every
  write, so a code can never exist twice.
- **Creation & deletion** (`pagelove/index.html` + `pagelove/assets/shawty.mjs`):
  the browser builds a minimal `<li itemscope itemtype="urn:LongURL">` fragment
  from the form and POSTs it directly to `/data/links.html#links`. Deletes go
  directly to `/data/links.html#l-{code}`, scoped by the authz rule. Schema
  defaults complete and validate the item; the platform returns the stored
  element.
- **Ownership** (`pagelove/system/authz.html` + `pagelove/system/schema.html`):
  every link stores the creator's identifier, taken from the session by the
  schema default. The server-rendered list filters on it. Deleting is scoped by
  an authorization selector so users can only remove their own links.

## Repository layout

```
pagelove/   files deployed to the host, mirroring their site paths
  assets/   shawty.css, shawty.mjs
  data/     links.html (an empty container; live data lives only on the host)
  system/   authz.html, schema.html, triggers.html
  index.html the app page
tests/      unit tests (offline trigger harness) and Cucumber end-to-end tests
```

## Tests

```bash
cd tests
npm install
npm run test:unit   # offline tests of the triggers, about 0.2s
npm run test:e2e    # Cucumber against the live host
```

- **Unit tests** run `triggers.html` in Node, using a harness that fakes
  Pagelove's storage and enforces the schema's `unique` rules. They cover
  delete ownership, status codes, and redirects. Schema defaults and the
  document-native POST path are exercised by end-to-end tests.
- **End-to-end tests** check the real platform: public and private paths,
  access rules, concurrent duplicate codes, and isolation between users.
  Scenarios that need a login are skipped until you save one for each
  test account:

  ```bash
  npx playwright open --save-storage=.auth/alice.json https://grin-veil-8450.onpagelove.com/auth/login
  npx playwright open --save-storage=.auth/bob.json   https://grin-veil-8450.onpagelove.com/auth/login
  ```

  Use two dedicated Google test accounts. `.auth/` holds live sessions and is
  git-ignored. Signed-in scenarios create and delete only `zztest-` links.
  Point them at another host with `BASE_URL=https://… npm run test:e2e`.

The test tooling comes from [pl-test-kit](https://github.com/eli7pm/pl-test-kit).
