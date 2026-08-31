# decisions.md

## Brief (problem 3 — self-chosen)

**The problem.** SSO Detective is a diagnostic tool for engineers debugging a broken SAML-based
SSO login (IdP-initiated flow — e.g. a user clicking "Netflix" from inside Okta's app dashboard).
Today, debugging a failed SSO login means opening browser dev tools, digging through the Network
tab for a hidden `SAMLResponse` POST field, hand-decoding it from base64, and eyeballing raw XML
to guess what's wrong. SSO Detective replaces that with: paste the response in, get a plain-English
answer for why the login would succeed or fail. The audience is engineers who set up or support
SSO integrations — this is a tool I'd genuinely use myself.

**The hard part.** Validating a SAML response isn't one check, it's several independent trust
questions that all have to be answered correctly. The hardest of these is signature verification
done for real — not "does a `<Signature>` tag exist," but genuine cryptographic proof that the
content wasn't altered after signing. Close behind is XML Signature Wrapping (XSW) detection: a
real, documented SAML vulnerability where an attacker duplicates a legitimately-signed assertion
and injects a forged one alongside it, so a naive parser reads the forged data while the signature
technically still validates against the real one.

**The slice.** One end-to-end path, entirely client-side: paste a SAMLResponse plus the app's
Entity ID, ACS URL, and IdP certificate → the browser decodes, parses, normalizes, runs five
independent checks (signature, timing, audience, recipient, XSW), and returns a report with one
headline root-cause reason. The edge case I went deepest on is real RSA signature verification
using the Web Crypto API, including catching a genuine canonicalization bug during development
(see decision 4) — not something I'm claiming works from theory alone.

**Why this instead of a fixed prompt.** SAML/SSO debugging is work I actually do, so the checks,
priority ordering, and edge cases reflect real failure modes rather than guesses. It also has a
genuine hard sub-problem — doing real signature cryptography in a static, serverless frontend —
that most "SAML checker" builds sidestep entirely by requiring a backend.

---

## Decisions

### 1. Frontend-only architecture — no backend, no database
**Decision:** The entire app is a static Vite/React build. Decoding, XML parsing, normalization,
all five checks (including real signature cryptography), and history are performed in the
browser. Nothing is sent to a server.
**Alternatives considered:** An Express + MongoDB backend (an earlier version of this project),
with the frontend calling a `/api/validate` endpoint.
**Reasoning:** Given the goal of demonstrating frontend engineering specifically, and the
practical goal of a zero-config Vercel deploy, moving the entire pipeline client-side removes an
entire deployment surface (server hosting, database provisioning, CORS, environment variables)
without losing any real functionality — the validation logic doesn't need a server, it needs a
DOM parser and a crypto library, both of which browsers already provide. This also happens to be
a legitimate real-world advantage worth calling out: nobody has to trust this tool with a real
production SAML response over the network, since it never leaves their machine.
**Cut:** Any server-side persistence, any API surface, any deployment complexity beyond "push a
static build."

### 2. Real signature verification via the Web Crypto API, not a simulated check
**Decision:** `verifySignature.js` performs genuine RSA-SHA256 signature verification: it parses
the provided IdP certificate (via `node-forge`, which runs fine in the browser) to extract the
public key, canonicalizes the referenced signed element, computes its digest, and verifies both
the digest match and the signature bytes using `crypto.subtle`.
**Alternatives considered:** A structural-only check (does a `<Signature>` element exist), which
is what most "quick SAML checker" tools settle for when there's no backend available to run
Node's `xml-crypto`.
**Reasoning:** A structural-only check can't actually catch tampering — it would say a maliciously
edited response is "signed" just because a `<Signature>` tag is present. Real signature
verification is the single check that gives this tool actual security value rather than being a
glorified XML pretty-printer. Doing it with native Web Crypto (rather than pulling in a heavier
Node-oriented crypto library) keeps the bundle reasonably lean and works identically wherever the
static site is hosted.
**Cut:** Support for signature algorithms other than RSA-SHA256 (e.g. ECDSA, SHA-1). Real IdPs
occasionally use these; supporting every combination was out of scope for the time box. The
current implementation covers the common, modern case.

### 3. A custom XML canonicalizer, not a full W3C XML-C14N implementation
**Decision:** `canonicalize.js` implements a pragmatic canonicalization: sorted attributes, only
namespace declarations actually used within the subtree are rendered (whether declared locally or
inherited), and the `<Signature>` element is stripped before digesting.
**Alternatives considered:** Implementing the full W3C Exclusive XML Canonicalization spec, or
finding an existing browser-compatible C14N library.
**Reasoning:** Full C14N is a genuinely hard, narrow spec with edge cases (comment handling,
`xml:lang`/`xml:base` inheritance, unusual namespace redeclaration) that exist specifically to
handle adversarial or unusual XML shapes. Implementing it fully and correctly was a much larger
task than the 5-day window justified, and I'd rather ship a scoped, honest implementation than a
"complete" one I can't actually verify against the spec's test suite.
**What this means in practice:** This tool's signature check is fully trustworthy against
responses it generates itself (see decision 5) and against well-formed responses generally, but a
response from a real IdP (Okta, Azure AD) that uses unusual XML formatting the full spec would
normalize away might not verify correctly here even if it's genuinely valid. This is a real,
known limitation, not a hidden gap — a production version of this tool should use a
battle-tested C14N implementation.

### 4. A real bug I found and fixed during development, worth documenting
**Decision:** The canonicalizer originally included *all* namespace declarations inherited from
ancestor elements when canonicalizing a signed element, unconditionally.
**What went wrong:** This meant a `<SignedInfo>` element canonicalized on its own (during signing,
where it has no document ancestors) produced different bytes than the same element canonicalized
in place inside the full response (during verification, where it inherits additional namespace
declarations from the document root). Every one of my own generated samples failed signature
verification because of this — including the ones that should have passed.
**The fix:** Only emit a namespace declaration on the canonicalized root if some prefix inside the
subtree actually uses it — whether the declaration was local or inherited. This makes
canonicalization produce identical output regardless of whether the element is processed
standalone or embedded, which is precisely the class of problem real Exclusive C14N exists to
solve.
**Why this is in decisions.md:** This is a genuine example of "a naive approach breaks on the
non-obvious case" — I verified the fix by writing an isomorphic test that runs the actual browser
verification code path in Node (using the same Web Crypto API and the same canonicalizer, with
`xmldom` standing in for the browser's native `DOMParser`) against every sample, rather than
trusting the logic by inspection.

### 5. Sample library is genuinely signed, not faked
**Decision:** `scripts/generate-samples.mjs` is a dev-time-only script that generates a real RSA
keypair and self-signed certificate, builds SAML XML, and actually signs it — producing the
static `src/lib/samples.js` file. The "tampered" sample takes a validly-signed response and
mutates it *afterward*, so it fails the digest check for a real reason.
**Alternatives considered:** Hand-writing sample XML with placeholder signature values, and
special-casing the signature check to "pretend" to pass/fail for each sample.
**Reasoning:** Faked pass/fail results would mean the demo doesn't actually exercise the code path
being showcased — clicking through the samples would prove nothing about whether the signature
verification logic works. Generating real signed samples means every click on "Load sample" runs
the exact same cryptographic code a real IdP response would trigger.
**Cut:** Support for arbitrary user-supplied signing algorithms in the generator — it only
produces RSA-SHA256 samples, matching what the verifier supports (see decision 2).

### 6. History is stored in localStorage, not a database
**Decision:** Past validation runs are saved to the browser's `localStorage`, capped at the most
recent 30 entries.
**Alternatives considered:** No history at all; or a backend database (ruled out by decision 1).
**Reasoning:** History is a genuine convenience — being able to revisit a past diagnosis — but
doesn't need to survive across devices or browsers for this tool's use case (a single engineer
debugging their own integration). `localStorage` gives real persistence across page reloads with
zero infrastructure.
**Cut:** Cross-device sync, shareable history links, any server-side storage.

### 7. Parsing by XML namespace URI, never by prefix
**Decision:** All extraction in `validateSaml.js` uses `document.evaluate` with an explicit
namespace resolver mapping to the real, spec-defined namespace URIs, rather than matching on
literal tag prefixes.
**Reasoning:** Namespace prefixes are just local nicknames each IdP's XML generator picks —
Azure/ADFS and Okta emit different prefixes for the identical underlying namespace. Prefix-
matching would work against one hand-picked sample and then silently break on a response from a
different IdP.

### 8. Every check runs independently — non-fail-fast
**Decision:** All five checks run against every input, even if an earlier one has already failed;
results are collected into one report.
**Reasoning:** The tool's value is a complete picture in one pass rather than whack-a-mole
debugging (fix one thing, resubmit, discover the next failure).

### 9. A hardcoded priority order picks the single "headline" reason
**Decision:** When multiple checks fail, a fixed priority order — signature > xsw > timing >
audience > recipient — decides which single reason gets headlined, while all results stay visible
in the full checklist.
**Reasoning:** A signature or XSW failure means the response can't be trusted at all — that's a
security-relevant failure, distinct from a timing or config mismatch. I deliberately did not use
an LLM to generate this ranking or its wording: it would be non-deterministic (the same failure
worded differently run to run is bad for a diagnostic tool), and the actual hard part here is
correctly *detecting* failures, not wordsmithing sentences about them.

### 10. No user authentication
**Decision:** No login, no accounts, no user model.
**Reasoning:** This is a single-user diagnostic utility. Given the app has no backend at all
(decision 1), there's nothing for an account to authenticate against beyond the user's own
browser storage — auth would add complexity in service of nothing.
