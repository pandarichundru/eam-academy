# Changelog

## EAM Academy 2.0 (PRs #61–#69)

### Added & Enhanced
- **Unified Design Tokens (`study.css`)**: Neutral light/dark palette (`#FFFFFF`/`#F7F8FA`/`#171717`/`#2563EB` and `#111113`/`#18181B`/`#F4F4F5`/`#60A5FA`) plus semantic status variables.
- **100% Lesson Visual Coverage (`lesson-diagrams.json`, `lesson-notes.json`)**: Added 24 diagrams/notes (`L127`–`L150`) for full `187/187` coverage enforced by `scripts/check-content.py` and `scripts/build.py`.
- **Technical Architecture Tracer & Troubleshooting Academy (`architecture-academy.js`)**: Interactive 6-stage operation traces (`#architecture`) and symptom-based root-cause guides (`#troubleshoot`).
- **Interactive EAM & Flex SQL Simulator (`simulator.js`)**: Synthetic Work Orders (`R5EVENTS`), Stores & Stock Issues (`R5STOCK`/`R5TRANSLINES`), PO Receipts (`R5RECEIPTS`), and Flex SQL Sandbox (`#simulator`) with before/after database diffs.
- **Trigger & Procedure Execution/Dependency Analyzer (`app.js`)**: Source-grounded execution flow, Beginner/Intermediate/Advanced explanations, tables read/written, parameters, and transaction/cursor flags on `#code/...`.
- **Unified Search, Active Recall & Slide Print (`learning-tools.js`, `app.js`, `lesson-visuals.js`, `scripts/build.py`)**: Indexed First Principles, Architecture, Simulator, and Troubleshooting in `⌘K` and `dist/search-index.json`; added `#progress` review queue, per-chapter `#sql-tutorial` grain checks, `#table/...` dialect notes, and presentation slide print.

## Unreleased (`design/lesson-page-enhancements`)

### Enhanced — Lesson page UX
- **Bug fix (`app.js`)**: sidebar link "First Principles &amp; Claude Method" rendered a literal `&amp;` because `A()` already escapes labels.
- **Sidebar**: per-module progress bar, status dot per lesson, accent bar and `aria-current` on the active lesson, "Up next" card, and a lesson filter.
- **Lesson toolbar**: single filled primary action; Focus mode and Present lesson grouped in a "View" menu; icon-only Bookmark; flat metadata with "Lesson N of M"; the reading-progress bar now replaces the toolbar's bottom rule and sticks under the header, revealing a compact title + "Mark complete" bar after scrolling.
- **Hero diagram (`lesson-visuals.js`, `study.css`)**: hint line, "Explored N of M" counter, unexplored dots, distinct hover vs selected styles, thicker connectors with the active branch highlighted, and a reduced-motion-safe explanation swap.
- `sw.js` cache version bumped; `study.css` cache-buster updated.

## Unreleased (`feat/first-principles-claude-method`)

### Enhanced — First Principles & Claude Method Curriculum Upgrade
- **100% Curriculum & Introduction Rewrite (`curriculum.json`, `introduction.json`, `enrichment.json`)**: Upgraded all 187 lessons (`INTRO01`–`INTRO07` and `L001`–`L180`) with irreducible first principles, realistic `PLANT01` operational scenarios, concrete process diagrams/flows, and worked examples across functional, technical SQL, intro, and consulting tracks.
- **First Principles + Claude Method Dataset (`first-principles.json`)**: Added structured guides for all 187 lessons featuring `bedrock` axioms, under-the-hood R5 table mental models, 3-way Assumption Autopsies (`hard` constraint vs. `config` policy vs. `myth`), Socratic *Pause & Predict* checkpoints (`question`, progressive `hint`, `reasoning`), plain-English Feynman prompts (`strongSignal` & `jargonTrap`), and explicit production `failureMode` diagnostics.
- **Full Scenario Quiz Coverage (`quizzes.json`)**: Expanded from 51 to 194 scenario-based quizzes (100% coverage across all 187 lessons).
- **Pedagogy Guide & Interactive UI (`app.js`, `field-guide.js`, `lesson-visuals.js`, `workshops.js`, `sql-tutorial.js`, `study.css`, `index.html`)**:
  - Added the `#method` study guide page with research synthesis and copyable EAM Socratic/First-Principles study prompts.
  - Added interactive Socratic hints/reasoning drawers, per-profile prediction tracking (`socraticDone`), Feynman self-explanation draft persistence (`feynmanDrafts`), and First Principles presentation/workshop cards across all 12 workshops and lesson screens.
- **Static Build & Schema Validation (`scripts/build.py`, `scripts/validate-schemas.py`, `scripts/check-content.py`, `scripts/check-links.py`, `sw.js`)**: Enforced schema/completeness validation for `first-principles.json`, 187-lesson enrichment, and 100% quiz coverage, plus pre-rendered First Principles/Socratic/Feynman sections in `/dist/learn/<slug>/index.html`.

## Previous (`improvement/all-phases`)

### Added
- **Static pre-rendering (`scripts/build.py`)**: Generates `/dist` with static HTML for the home page, 187 individual lesson pages (`/learn/<slug>/index.html`), `sitemap.xml`, `robots.txt`, `404.html`, `search-index.json`, and per-lesson JSON chunks (`/learn/_chunks/`), plus a hash-route redirect shim.
- **Documentation & Governance**: Added `docs/AUDIT.md`, `docs/CONTENT_RISKS.md`, `docs/content-audit.csv`, `LICENSE` (MIT for code, CC BY-NC-SA 4.0 for content), `CONTRIBUTING.md`, and GitHub issue templates.
- **SEO & Social**: Updated `<title>`, 150–160 char meta description, `<link rel="canonical">`, Open Graph, Twitter Card tags, `social-preview.svg`, and `social-preview.png` (1200×630).
- **CI/CD**: Added `scripts/validate-schemas.py` and `scripts/check-links.py`; updated `.github/workflows/checks.yml` and `.github/workflows/pages.yml` to build and validate `/dist` before deploying to GitHub Pages.

### Fixed
- Added `<noscript>` fallback and visible JS-failure error state in `index.html` and `app.js` replacing the endless "Loading academy…" message.
- Added `introduction.json` and `social-preview.png` to `sw.js` offline cache list.
- Expanded `README.md` with full feature list, local run instructions, content structure, and contribution guide.
