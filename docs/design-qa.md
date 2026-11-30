# Design baseline and review

Baseline commit: 26ad6d7. The archive contains 48 Chromium viewport screenshots of the picker, Home, Curriculum, L129, synthetic SQL lab, Technical Library, My Learning and 404. Each was captured at 360, 768 and 1280 px in light and dark mode, with reduced motion enabled and an isolated learner session.

The production build generates 187 lesson pages. Content, schema and link checks passed. A local mobile Lighthouse run of the initial profile picker scored 61 for performance and 100 for accessibility, best practices and SEO. These are baseline measurements on one route. The repository shell supplies neither Supabase configuration meta tags nor a global configuration initializer; deployment-specific overrides were not inspected.

## Review a change

- Capture the affected views before and after at all three widths and in both themes. Inspect clipping, horizontal scrolling and keyboard focus.
- Use Tab, arrows, Enter and Escape to select a learner, open navigation, search, visit a lesson and return to Home.
- Exercise touch navigation, the SQL editor and local result scrolling in a narrow viewport.
- Check reduced motion, stored profile progress and SQL drafts after a reload.
- After an online visit, verify that the service worker controls the page, disconnect and revisit cached pages.
- Run the content checks, schema validation, static build and built-site link check before review.
