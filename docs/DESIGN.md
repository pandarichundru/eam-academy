# Academy design reference

Open styleguide.html to inspect the shared buttons, panels, progress, status pill and empty-state treatments in both themes. Use the same markup in the app.

tokens.css owns the active shared palette, learner accents, type scale and elevation aliases. The study stylesheet imports it in the existing tokens layer. The original style sheet still supplies fallback colors to standalone legacy pages. Home has a route-specific cream palette. Preserve both until their callers have been visually compared.

Use the learner name or initials with every learner accent and pair the avatar fill with --avatar-ink. Use the existing spacing and motion tokens. Keep lesson prose within 68 characters, horizontal scrolling inside data tables, and reduced-motion settings intact.
