<h1>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
  <img src="docs/logo.svg" height="56" alt="Better Scraper">
</picture>
</h1>

[Türkçe](README.tr.md)

A Chrome extension that turns websites into files you can use. It collects products, blog posts, lists, images and contact details, and saves them for Excel, Shopify, WooCommerce or WordPress. Everything runs in your browser. The interface is in English and Turkish.

<p>
  <img src="docs/products-en.png" width="270" alt="Products tab showing a crawled store with export buttons">
  <img src="docs/blog-en.png" width="270" alt="Blog tab showing 60 collected posts">
  <img src="docs/list-en.png" width="270" alt="List tab showing rows collected from three pages">
</p>

## What it does

| Tab | Collects | Saves as |
|---|---|---|
| **Products** | A whole store or the open category page: price, barcode, variants, images, description | Excel, Shopify CSV, WooCommerce CSV, CSV, JSON |
| **Blog** | Every post on the site or the open post: text, HTML, date, author, categories, tags, images | Excel, WordPress import file, Markdown, CSV, JSON |
| **List** | Any repeating boxes or table rows, across next pages, "load more" buttons and endless scroll | Excel, CSV, JSON |
| **Bulk** | Contact details, products, posts, text or your own CSS selectors from a list of addresses | Excel, CSV, JSON |
| **This page** | Images, contact details and text of the open page | Images, text |

- **Reads the best source first.** Shopify, WooCommerce and WordPress public data, then structured data, RSS and sitemaps, then the page itself.
- **Works internationally.** It recognises over 30 currencies and "next page" buttons in more than a dozen languages.
- **Imports arrive as drafts,** so nothing goes live by accident.

## Install

**Windows:** [download the installer](https://github.com/ruacoronal/better-scraper/releases/latest/download/better-scraper-install.cmd) and run it. It downloads the latest version to a folder in your user directory, opens Chrome, copies what you need to paste and tells you where to click. Run it again to update. The file is not signed, so Windows may warn you about it; it is [short and readable](install.cmd).

**Mac, Linux or by hand:**

1. [Download the zip](https://github.com/ruacoronal/better-scraper/releases/latest/download/better-scraper.zip) and unzip it to a folder you will keep.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the folder that contains `manifest.json`.
4. Click the Better Scraper icon in the toolbar.

Chrome only allows one-click installs from the Chrome Web Store, and Better Scraper is not listed there yet.

Chrome 125 or later is required. The language follows your browser and can be changed with **TR / EN** at the top of the panel.

## Good to know

- Crawls stop at 500 products or 200 posts by default. Change this in **Settings**.
- Page crawling follows the `User-agent: *` rules in `robots.txt`, waits between requests and slows down when a site asks it to. It does not get around logins or CAPTCHAs.
- Text and images usually belong to the site's owner. Check the site's terms and get permission before you republish anything.
- The optional AI step needs a Chrome version with the built-in model. It only fills empty fields, and drops a name, brand, price or barcode that does not appear on the page.

## Development

There is no build step. Edit the files, then reload the extension.

```sh
npm install
npx playwright install chromium
npm test         # headless, against local mock sites
npm run zip      # dist/better-scraper-<version>.zip for the Chrome Web Store
npm run assets   # regenerate icons and copy fonts
```

Names in the code are Turkish. The main files:

| File | Role |
|---|---|
| `motor/cikar.js` | Extraction engine. Plain functions that take a document and its address |
| `motor/tarayici.js`, `motor/blog.js` | Store crawler and blog crawler |
| `motor/ag.js`, `motor/harita.js` | Polite fetching, background tabs, robots.txt and sitemaps |
| `motor/disa.js` | Excel, CSV, Shopify, WooCommerce, WordPress and Markdown writers |
| `motor/dil.js` | Interface translations |
| `panel/` | Side panel |

**Add a language:** add a section to `SOZLUK` and a line to `DILLER` in `motor/dil.js`, then create `_locales/<code>/messages.json`. `npm test` lists any missing text.

**Change `motor/cikar.js`:** increase `SURUM` at the top, so open tabs load the new version.

## License

[MIT](LICENSE). Fonts and icons have their own licenses, listed in [THIRD_PARTY.md](THIRD_PARTY.md). See also [PRIVACY.md](PRIVACY.md).
