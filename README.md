# TJH Digital consulting website

The existing static HTML/CSS site uses a small Python standard-library build to share navigation, forms and metadata across pages. No package install or frontend framework is needed for production.

## Local review

Use Python 3.9+ and Node 22+. From this directory run:

    python3 scripts/build.py
    node --test tests/*.test.mjs
    PORT=8080 node scripts/preview.mjs

Visit http://127.0.0.1:8080/ and /services/fractional-ai/. The preview server runs the same validation code as the Netlify Function, then accepts valid inquiries locally without storing them or emailing anyone.

## Source and routes

- index.html contains the homepage body. templates/ contains the shared page layout, privacy, inquiry, fractional offers, and existing quantitative architecture/pricing content.
- services.json defines the six services and their detail routes. inquiry-options.json defines the engagement models and budget choices used by the form and server validator.
- scripts/build.py renders HTML, JSON-LD, canonical and social metadata, robots.txt and sitemap.xml into dist/. Build before serving. Existing homepage fragments and /thank-you.html remain supported.
- inquiry.js carries allowlisted campaign labels between internal links and into the form. It uses no browser storage or third-party analytics. Basic inquiry submission works without JavaScript.
- netlify/functions/inquiry.mjs validates URL-encoded requests at /api/inquiry and posts accepted fields to the existing Netlify contact form. The confirmation page registers the static form schema at build time.

## Release after approval

1. Review the diff, public prices, privacy copy, screenshots, and the hourly and scoped quant offers in templates/quant.html. Keep review screenshots outside the publish directory.
2. Once deployment is approved, use an authorized Netlify deploy preview first. Use netlify.toml's build command, dist publish directory and function directory. Confirm Node 22+ for build and Functions. Check Forms detection is enabled for the site.
3. Submit one authorized test inquiry on that deployment. Verify the contact inbox saved the service, model, budget and campaign labels, and verify the intended recipient under Netlify form submission notifications. A successful test in the local preview does not verify the vendor or email. Set any email destination privately in Netlify.
4. After production approval, merge or push the reviewed revision to the Netlify-connected main branch. Check the homepage, fractional page, sitemap, and inquiry receipt on the production domain. Use Netlify's previous successful deploy to roll back if required.

## Campaigns and conversions

Example destination: /services/fractional-ai/?utm_source=linkedin&utm_medium=paid_social&utm_campaign=fractional-ai

Use non-identifying campaign labels. Count accepted contact form records with conversion=consulting_inquiry, grouped by utm_source and utm_campaign. Exclude test or spam records. Visiting or reloading the confirmation URL does not generate a conversion. Each accepted submission is a lead event, not a unique company or a booked calendar slot. No ad pixels are installed.

## Portfolio images

PrayerWeb uses its existing Android store screenshots. TradingAssist uses the approved source-rendered mobile feed preview with fixture data. OnlyQQQ uses its local iOS simulator Signals screen in sample-data preview mode. Sample prices and indicators illustrate the interface.
