# Dave's File Converter

[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://reactjs.org/)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![daisyUI](https://img.shields.io/badge/daisyUI-1ad1a5?style=for-the-badge&logo=daisyui&logoColor=white)](https://daisyui.com/)

Convert images, PDFs, and spreadsheets in the browser. Files stay on the device: nothing is uploaded, and there is no server or paid API.

## Features

- Images: PNG, JPG, WebP, AVIF (when the browser can encode it), BMP, and ICO, with optional resize and quality. GIF files are read as a still frame.
- PDFs: images to a PDF, merge, split or extract pages, and PDF pages to PNG or JPG.
- Data: CSV, JSON, XML, YAML, and XLSX, with a preview before download.
- Drag and drop or the file picker, batches, per-file status, and download one file or a ZIP.
- Friendly limits when a file or a batch is too large for the tab.
- Light and dark themes, a responsive layout, and keyboard-reachable controls.
- Heavy libraries load only when a tool needs them.
- A Chrome extension build that reuses this same app, without analytics.

![Image converter after turning two PNGs into WebP](docs/convert.png)

## Local development

Requires Node.js 22.13 or newer.

```bash
npm install
npm run dev
```

Open [http://localhost:5173/file-converter/](http://localhost:5173/file-converter/). The dev server redirects `/` to that path so it matches the GitHub Pages project URL.

## Scripts

| Script            | What it does                                                        |
| ----------------- | ------------------------------------------------------------------- |
| `npm run dev`     | Start the Vite dev server                                           |
| `npm run build`   | Typecheck, build `dist/`, and add `404.html` for client-side routes |
| `npm run build:extension` | Typecheck and build the Chrome extension into `dist-extension/`, then zip it |
| `npm run preview` | Serve the production build                                          |
| `npm run lint`    | Run ESLint                                                          |
| `npm test`        | Run Vitest unit tests for the conversion helpers                    |

## Chrome extension

The extension is the same React app. The website build stays a browser-router PWA with Google Tag Manager. The extension build uses a hash router, bundles the pdf.js worker, fonts, CMaps, and wasm locally, and does not include Tag Manager, the service worker, or any remote script.

Clicking the toolbar icon opens the converter in a full tab. The extension asks for no extra permissions. Downloads use the browser’s normal file download.

### Load it unpacked

```bash
npm install
npm run build:extension
```

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked**.
4. Choose the `dist-extension` folder.
5. Click the toolbar icon. The converter opens in a tab.

Reload the extension on `chrome://extensions` after each rebuild.

### Build the zip

`npm run build:extension` writes `dist-extension/` and `file-converter-extension-<version>.zip`. The zip has `manifest.json` at its root, which is what the Chrome Web Store expects. The manifest version is copied from `package.json` during the build.

### Publish to the Chrome Web Store

1. Register a [Chrome Web Store developer account](https://chrome.google.com/webstore/devconsole). There is a one-time US $5 registration fee.
2. Build the zip with `npm run build:extension`.
3. In the developer dashboard, create a new item and upload `file-converter-extension-<version>.zip`.
4. Fill in the listing:
   - Short description: `Convert images, PDFs, and spreadsheets locally. Files never leave your device.`
   - Icon: `extension/icons/icon-128.png` (128×128).
   - Screenshots: 1280×800. Examples are in [`docs/extension/`](docs/extension/).
   - Category: Productivity, or Tools.
5. Privacy practices: the extension does not collect or transmit user data. Conversions run locally in the browser. It does not use analytics, and it does not request host permissions. Say that plainly on the privacy form, and link a privacy policy if the dashboard asks for one. The website’s Google Tag Manager snippet is not part of the extension.
6. Submit for review.

To publish a GitHub Release with the zip attached, keep the git tag equal to `v` plus the `package.json` version, then push the tag:

```bash
git tag v1.0.0
git push origin v1.0.0
```

[`.github/workflows/extension-release.yml`](.github/workflows/extension-release.yml) builds the zip and attaches it to the release. After the Web Store listing exists, set `chromeWebStoreUrl` in [`src/config/extension.ts`](src/config/extension.ts) so the website button points at the listing instead of the releases page.

## GitHub Pages

[`.github/workflows/pages.yml`](.github/workflows/pages.yml) publishes `dist/` to GitHub Pages on every push to `master`. The Vite `base` is `/file-converter/`.

Direct links such as `/file-converter/images` work because the build copies `index.html` to `404.html`, which GitHub Pages serves for unknown paths.

Pull requests and pushes to `master` also run lint, tests, the website build, and the extension build in [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

## Limitations

- Video, audio, HEIC, SVG, and Office documents (Word, PowerPoint, legacy `.xls`) are not converted.
- GIF export is not available. An animated GIF becomes its first frame.
- AVIF export depends on the browser. If it cannot encode AVIF, that choice is hidden.
- BMP output is uncompressed 24-bit, so transparency is flattened onto white and files can be large.
- ICO output is a single PNG inside the icon, at most 256 pixels on the long side.
- Password-protected PDFs are rejected. Merge and split copy pages; forms, attachments, and some annotations may not survive.
- PDF page export is a picture of the page, not extracted text. At most 80 pages are processed at a time.
- The first row of a CSV or spreadsheet is the header. Nested values become text when the target is a flat table. Multiple XLSX sheets become separate groups in JSON, YAML, and XML.
- Size limits, so the tab stays responsive: 25 MB per image (20 files), 40 MB per PDF (12 files), 8 MB per data file (10 files), and 80 MB for a batch.
- Very large images are capped at 8192 pixels per side.

## Project layout

```
src/lib/image     canvas, BMP, and ICO conversion
src/lib/pdf       pdf-lib merge, split, and image pages; pdf.js rendering
src/lib/data      CSV, JSON, XML, YAML, and XLSX
src/pages         Home, Images, PDF, and Data
extension/        Manifest V3 service worker, theme bootstrap, and icons
```

Spreadsheets use [`read-excel-file`](https://www.npmjs.com/package/read-excel-file) and [`write-excel-file`](https://www.npmjs.com/package/write-excel-file). CSV uses Papa Parse, YAML uses js-yaml, and XML uses fast-xml-parser. ZIP downloads use fflate.
