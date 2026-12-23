# pagewarden

Point pagewarden at a web page and it tells you what that page does before a visitor agrees to anything: which ad and analytics trackers load, which cookies they set, and whether the privacy policy is easy to find. Every finding comes with the network request, cookie or link that proves it.

pagewarden is built as one engine with plug-in check modules. v0.1 ships the privacy and compliance module. Accessibility (WCAG) and AI-security modules are next on the [roadmap](#roadmap).

**Website:** [haybaler.github.io/pagewarden](https://haybaler.github.io/pagewarden/), with real scans of three B2B homepages.

> pagewarden reports what a page did when it loaded. It does not give legal advice or decide whether a site is compliant.

## Quick start

```bash
git clone https://github.com/haybaler/pagewarden
cd pagewarden
npm install
npx playwright install chromium
npm run scan -- https://example.com
```

The scan writes a folder called `pagewarden-report` with:

| File | What it holds |
| --- | --- |
| `report.md` | Findings for people to read |
| `report.json` | The same findings for scripts, CI and AI coding agents |
| `screenshot.png` | Full-page screenshot as the visitor first saw it |
| `page.html` | The page's HTML after its scripts ran |

### Options

```
pagewarden scan <url> [--out <dir>] [--fail-on high|medium|low] [--no-exa] [--allow-local]
```

- `--fail-on high` exits with code 1 when a high-severity finding is present, so you can fail a CI build on it.
- `--allow-local` lets you scan your own dev server on `localhost`. Without it, pagewarden refuses local and private-network addresses.
- Set `EXA_API_KEY` to add a one-sentence description of the site to the report, using [Exa](https://exa.ai). Everything else works without it.

## What v0.1 checks

| Check | What it flags | Severity |
| --- | --- | --- |
| `privacy/trackers-before-consent` | Ad, analytics and session-replay vendors (Meta, Google, TikTok, LinkedIn, Hotjar, Clarity and about 15 more) that load or set cookies before the visitor clicks anything | High for ads and session replay, medium for analytics, low for tag managers and Google Consent Mode's cookieless pings |
| `privacy/privacy-policy-link` | A page with no visible link to a privacy policy | High when the page has an email or password field, otherwise medium |

The render step never clicks, scrolls or accepts a banner, so everything it records happened before any consent could have been given.

## How it works

1. **Render.** Loads the page once in headless Chromium with a fresh profile and records every request, cookie, link and the final HTML.
2. **Context.** Works out what kind of site it is (forms, shop, health) and, with an Exa key, what the business does.
3. **Checks.** Each check module reads the same snapshot and returns findings. Modules never touch the browser.
4. **Report.** JSON and Markdown, with evidence on every finding.

## Safety rules

- **Passive checks** read only what any visitor's browser already receives, and can run on any public URL. Everything in v0.1 is passive.
- **Active checks** (planned for v0.5) send test input, such as prompt-injection strings to a site's own chatbot. The engine refuses to run them until the user proves they own the domain with a DNS TXT record or a `/.well-known/pagewarden.txt` file.
- pagewarden scans one page per run and identifies itself in its user agent.

## Roadmap

| Release | Scope |
| --- | --- |
| v0.1 | Render, trackers before consent, privacy policy link, JSON and Markdown reports |
| v0.2 | Global Privacy Control test, consent banner detection, cookie inventory, Exa lookups for unlinked policies and unknown trackers, GitHub Action |
| v0.3 | Accessibility module on axe-core (WCAG 2.2), screenshot crops per finding, source links for the rules each finding touches |
| v0.4 | Passive AI-security checks: AI API keys exposed in page code, AI chat widgets and their vendors, AI crawler rules |
| v0.5 | Ownership verification, then active checks on verified domains only |

Each release has to be accurate on a test set of real sites before the next module starts.

## Contributing

New checks are small, self-contained modules. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
