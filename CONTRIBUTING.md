# Contributing to pagewarden

Thanks for helping. The most useful contributions are new check modules, new entries in the tracker list, and real pages where pagewarden got something wrong.

## Setup

```bash
npm install
npx playwright install chromium
npm test
```

`npm test` runs the unit tests and one end-to-end test that renders local fixture pages. The end-to-end test is skipped when Chromium isn't installed, and it never makes network requests outside your machine.

## Writing a check module

A check is one file that exports a `Check`:

```ts
import type { Check } from "../../types.js";

export const myCheck: Check = {
  id: "privacy/my-check",        // module/name, stable once released
  title: "What a passing page does",
  module: "privacy",              // privacy | accessibility | ai-security
  mode: "passive",                // passive | active
  run(snapshot, context) {
    // Read snapshot.requests, snapshot.cookies, snapshot.links, snapshot.html,
    // snapshot.headers and context.signals. Return [] when the page passes.
    return [];
  },
};
```

Then add it to `src/checks/index.ts` and add tests in `test/`.

Rules for every check:

1. **Read the snapshot only.** Checks never open their own browser or network connections. If a check needs something the snapshot doesn't capture, add it to the render step in a separate pull request.
2. **Passive unless it can't be.** A check that sends input to the site (forms, chatbots, APIs) must set `mode: "active"`. The engine runs active checks only on domains the user has verified they own.
3. **Evidence on every finding.** Each finding lists the request, cookie, link or note that proves it.
4. **Describe, don't judge.** Say what the page did and which rule it may touch. Don't say a site is or isn't compliant.
5. **No secrets in output.** If a check finds a key or token, show only its first and last 4 characters.

## Adding a tracker

Add an entry to `src/data/trackers.ts` with the vendor's name, category and request hosts, and a test in `test/checks.test.ts` that matches one of its real request URLs.

## Reporting a wrong result

Open an issue with the URL, the finding, and what the page actually does. False positives are bugs.
