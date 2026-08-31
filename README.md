# SSO Detective

A frontend-only tool that diagnoses why a SAML SSO login is failing. Paste a
SAMLResponse (base64 or raw XML), tell it your app's real Entity ID, ACS URL,
and IdP certificate, and it tells you — in plain English — whether the
response is valid, and if not, the single most likely reason why.

**No backend. No database.** Everything — decoding, XML parsing, and real
RSA signature verification — runs in the browser via the Web Crypto API.
Deploy it as a static site (Vercel, Netlify, GitHub Pages, anywhere).

## Setup

```bash
npm install
npm run dev
```

Open the printed local URL. That's it — no environment variables, no
database, no server to start.

## Build

```bash
npm run build
```

Output goes to `dist/` — a plain static site, ready to deploy anywhere.

## Deploy to Vercel

```bash
npm install -g vercel
vercel
```

Vercel auto-detects the Vite build — no configuration needed. Or connect
the repo in the Vercel dashboard and it'll build automatically on push.

## How it works

```
Paste SAML response
  -> decode()      base64 or raw XML -> XML string
  -> parseXml()    XML string -> DOM (native browser DOMParser)
  -> normalize()   DOM -> consistent shape, regardless of which IdP sent it
  -> 5 checks, all run every time:
       - signature   real RSA verification via Web Crypto, against a
                      canonicalized digest of the referenced element
       - timing      NotBefore / NotOnOrAfter vs now, with clock skew
       - audience    does <Audience> match your configured Entity ID
       - recipient   does Recipient match your configured ACS URL
       - xsw         duplicate <Assertion> elements or duplicate IDs
                      (a real SAML signature-wrapping attack pattern)
  -> rank()        picks the single most likely root cause if anything failed
```

All of this lives in `src/lib/` as plain, framework-free JS — no React
imports — so it's independently readable and testable.

## Project structure

```
src/
  lib/
    validateSaml.js      orchestrator: decode -> parse -> normalize -> checks -> rank
    verifySignature.js   real Web Crypto signature verification
    canonicalize.js      custom XML canonicalizer (see decisions.md for scope)
    formatXml.js         pretty-printer for the raw XML viewer
    samples.js           auto-generated, genuinely signed demo SAML responses
  components/
    IntakeForm.jsx        SP config + SAML paste + sample picker
    ResultsPanel.jsx       verdict + checklist + claims + XML viewer
    CheckRow.jsx / VerdictStamp.jsx / FilmStrip.jsx / EmptyState.jsx
    HistoryPanel.jsx       past runs, persisted via localStorage
    Nameplate.jsx          header / tab navigation
scripts/
  generate-samples.mjs    dev-time tool that produces src/lib/samples.js
                           with real signed XML (not shipped in the app)
```

## Regenerating the demo samples

The sample library (`src/lib/samples.js`) is not hand-written — it's
generated once by `scripts/generate-samples.mjs`, which creates a real
RSA keypair and self-signed certificate, builds SAML XML, and actually
signs it. This means the "Valid response" sample has a genuine signature
the app verifies for real, and the "Tampered after signing" sample is
genuinely mutated content that genuinely fails the digest check — nothing
in the demo is faked.

To regenerate (only needed if you change the sample XML structure):

```bash
node scripts/generate-samples.mjs > src/lib/samples.js
```

See `decisions.md` for the reasoning behind the architecture and its
known limitations.
