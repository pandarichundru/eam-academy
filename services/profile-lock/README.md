# Academy profile PIN verifier

Deploy server.mjs on a single persistent Node 20+ instance behind HTTPS. Mount the existing private academy-device-setup.json outside the public site and set PIN_SETUP_FILE to its path. Set ACADEMY_ORIGIN to the site's origin (for GitHub Pages, https://pandarichundru.github.io). Start with node services/profile-lock/server.mjs. PORT defaults to 8787. Disable request-body logging at the proxy.

Set the GitHub Actions repository variable ACADEMY_PIN_ENDPOINT to the service's HTTPS /verify URL and rebuild Pages. Only this URL is included in the public site. The desktop and mobile picker opens directly on all three cards. Browsers provisioned under the previous release retain local verification. Fresh browsers require the service.

This gate controls profile selection in the UI. Browser storage and optional Supabase row access are separate.
