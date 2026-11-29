# TurnAhead UI integration

The landing page is original TurnAhead HTML/CSS, not an imported Watermelon template. The prior Feature 1 block, boxed role explorer, process grid and trust grid were removed. The full page uses a centered hero and wide ticket stage, alternating narrative product stories, a dark workspace showcase and a full-bleed closing section. Animated components are mounted separately within the relevant stories. The Watermelon Landing 01 source was studied for page rhythm, shared section spacing, strong headings, framed product visuals, and spring-based interaction.

Actual Watermelon animated components are sourced from https://github.com/WatermelonCorp/watermelon-platform/tree/f79dc8fa1aa60088b32953ea3b402e05514664f5/src/data/contents/animated-components (MIT): Continuous Tabs, Show QR, Labeled Progress Indicator and Shimmer Button. Adaptations: role selector with theme and focus styles, accessible QR disclosure with the homepage patient journey URL, controlled sample queue progress rather than cycling labels, and semantic shimmer link. Preview data is explicitly fictional and no private data is loaded. Existing 3D ticket and navigation remain separate. Static fallback is retained.

Bklit remains pinned to https://github.com/bklit/bklit-ui/tree/76299da6981e2494836be5ce842720a7fb057891. Actual upstream chart components are bundled locally; sparse-line fallback preserves missing values. Permissions and exports are unchanged.

Build from a clean checkout: npm install --prefix ui-build --no-package-lock, then node ui-build/build.mjs. Browser and Pages workflows build the same sources. No runtime CDN or global preflight; MIT notices accompany bundles.
