# Dave's File Converter

[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://reactjs.org/)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![daisyUI](https://img.shields.io/badge/daisyUI-1ad1a5?style=for-the-badge&logo=daisyui&logoColor=white)](https://daisyui.com/)

Convert images, PDFs, and spreadsheets in the browser. Files stay on the device: nothing is uploaded, and there is no server or paid API.

**[Install from the Chrome Web Store](https://chromewebstore.google.com/detail/daves-file-converter/knijbfibcfjekbocgemcdddilpjhmfgl)**

## Features

- Images: convert from PNG, JPG, WebP, AVIF, GIF, HEIC/HEIF, BMP, and ICO. Save as PNG, JPG, WebP, AVIF (when the browser can encode it), BMP, and ICO, with optional resize and quality. GIF files are read as a still frame. HEIC and HEIF are input only.
- PDFs: convert from PDF, or from PNG, JPG, WebP, GIF, AVIF, HEIC/HEIF, BMP, and ICO when making a PDF. Save as PDF, or as PNG or JPG when exporting pages. The PDF tool opens on PDF to images.
- PDF page tools: merge, reorder pages by dragging or with Move buttons (with thumbnails), rotate, delete, extract chosen pages, and split into separate files by ranges (such as 1-3, 4-6, 7-) or every few pages.
- PDF compression: either re-render pages as JPEG at a chosen quality and DPI (smallest file, but text is no longer selectable), or a lossless cleanup that keeps text selectable. If the result is not smaller, the original is kept.
- Image target size: enter a size such as 500 KB, and JPG, WebP, or AVIF output searches for the best quality under your chosen quality, then shrinks the picture if needed. It says so when the target cannot be met.
- Saved presets: save the current Images, Compress PDF, or Data settings under a name, apply them in one click, and delete them. They stay on the device.
- Before and after sizes on converted files, with the percent saved or added.
- Extension right-click menus, all local:
  - On an image: Convert this image (opens the side panel), or Save as PNG, Save as JPG, Save as WebP, and Compress, which download right away without opening the panel.
  - On a link to a PDF, CSV, XLSX, JSON, XML, YAML, or image: Convert this file opens it in the matching tool.
  - On a PDF open in Chrome: PDF to images. The toolbar icon's right-click menu also has PDF to images (this tab), for when Chrome's PDF viewer does not show extension menu items.
  - Anywhere on a page: Save table as CSV or Save table as Excel. It uses the table that holds your selected text, or else the largest table on screen. Merged cells (colspan and rowspan) keep their text in the first cell so columns line up.
  - On the toolbar icon: Open full app, and Toolbar icon style (Default, Light, Dark, Custom), kept in sync with Settings.
- Data: convert from and save as CSV, JSON, XML, YAML, and XLSX, with a preview before download.
- Drag and drop or the file picker, batches, per-file status, and download one file or a ZIP.
- Friendly limits when a file or a batch is too large for the tab.
- Light and dark themes, a responsive layout, and keyboard-reachable controls.
- Heavy libraries load only when a tool needs them.
- A Chrome extension with a side panel for quick conversions, and a full-page app for the wider layout. No analytics in the extension.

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
| `npm run check:case` | Fail if two paths under `src` differ only by letter case         |
| `npm test`        | Run Vitest unit tests for the conversion helpers                    |

## Chrome extension

The extension reuses the same conversion code as the website. The website build stays a browser-router PWA with Google Tag Manager. The extension build bundles the pdf.js worker, fonts, CMaps, and wasm locally, and does not include Tag Manager, the PWA service worker, or any remote script.

Clicking the toolbar icon opens a compact converter in Chrome’s side panel. The side panel stays open while you choose files, drag files in, convert, and download. A toolbar popup closes when it loses focus, which is a poor fit for the file chooser and for downloads. The full app is still available from **Open full app**, for the wider layout and the same tools.

The extension asks for `sidePanel`, so the toolbar icon can open the panel; `storage`, so the toolbar icon choice and saved presets stay on the device; `contextMenus`, for the right-click menus; `activeTab`, so the image, linked file, PDF, or table you right-clicked can be read from that tab only when you choose a menu item; `scripting`, to read a table from the page (and show a short result message) only when you choose Save table or a quick image save; and `offscreen`, so quick saves and table exports can build the file and start the download without opening the panel. None of these add an install warning, and the extension asks for no host permissions. Some sites do not let extensions read their images or files; the converter then says so and asks you to save the file and drop it in. Downloads use the browser’s normal file download, so the `downloads` permission is not requested. Chrome 114 or newer is required.

Side panel Settings includes **Toolbar icon**: Default, Light, or Dark. That choice changes the toolbar icon only. The Chrome Web Store listing and `chrome://extensions` keep the default icon.

### Load it unpacked

```bash
npm install
npm run build:extension
```

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked**.
4. Choose the `dist-extension` folder.
5. Click the toolbar icon. The compact converter opens in the side panel.
6. Use **Open full app** if you want the full-page converter.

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
   - Screenshots: 1280×800. Side panel examples are [`docs/extension/panel-images-1280x800.png`](docs/extension/panel-images-1280x800.png) and [`docs/extension/panel-data-1280x800.png`](docs/extension/panel-data-1280x800.png).
   - Category: Productivity, or Tools.
5. Privacy practices: the extension does not collect or transmit user data. Conversions run locally in the browser. It does not use analytics, and it does not request host permissions. The permissions are `sidePanel`, so the toolbar icon can open the converter beside the page; `storage`, so the toolbar icon choice and saved presets stay on the device; `contextMenus`, for the right-click menus; `activeTab`, so the image, link, PDF, or table the user right-clicked can be read from that tab only when they choose a menu item; `scripting`, to read a page table and show a short result message only after the user chooses a menu item; and `offscreen`, to build the converted file and download it on the device without opening the panel. None of these add an install warning. Nothing read from a page leaves the device. Say that plainly on the privacy form, and link a privacy policy if the dashboard asks for one. The website’s Google Tag Manager snippet is not part of the extension.
6. Submit for review.

Bump the version in `package.json` and merge that change to `master` to release the extension. [`.github/workflows/extension-release.yml`](.github/workflows/extension-release.yml) reads that version on every push to `master`. If the tag `v<version>` does not exist yet, it builds the extension, creates the tag, and publishes a GitHub Release with `file-converter-extension-<version>.zip` attached. If the tag already exists, the workflow exits without doing anything. The same workflow can be started by hand from the Actions tab on `master`. The built manifest version is copied from `package.json`.

### Chrome Web Store API setup

This is a one-time setup. After it is done, bumping the version and merging to `master` both publishes the GitHub Release and submits that zip to the Chrome Web Store for review.

1. In [Google Cloud Console](https://console.cloud.google.com/), create or select a project and enable the **Chrome Web Store API**.
2. Create a service account. It does not need extra Google Cloud roles.
3. Create a JSON key for that service account and download it.
4. In the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole), open **Account** and add the service account email under the service account setting.
5. In the GitHub repository, add the JSON key as the Actions secret `CWS_SERVICE_ACCOUNT_KEY`. The item ID and publisher ID are already stored as the Actions variables `CWS_EXTENSION_ID` and `CWS_PUBLISHER_ID`.

Until that secret exists, the release workflow still publishes the GitHub Release and skips the store upload with a notice. If the store rejects an upload because a submission is already pending review, the workflow reports that and leaves the GitHub Release in place.

`chromeWebStoreUrl` in [`src/config/extension.ts`](src/config/extension.ts) is set to the published listing, so the website buttons point at the Chrome Web Store instead of the releases page.

## GitHub Pages

[`.github/workflows/pages.yml`](.github/workflows/pages.yml) publishes `dist/` to GitHub Pages on every push to `master`. The Vite `base` is `/file-converter/`.

Direct links such as `/file-converter/images` work because the build copies `index.html` to `404.html`, which GitHub Pages serves for unknown paths.

Pull requests and pushes to `master` also run lint, tests, the website build, and the extension build in [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

## Limitations

- Video, audio, SVG, and Office documents (Word, PowerPoint, legacy `.xls`) are not converted. HEIC and HEIF photos can be opened and saved as PNG, JPG, WebP, AVIF, BMP, or ICO. They are not an output format.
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
src/extension     Compact side-panel UI
extension/        Manifest V3 service worker, theme bootstrap, and icons
```

Spreadsheets use [`read-excel-file`](https://www.npmjs.com/package/read-excel-file) and [`write-excel-file`](https://www.npmjs.com/package/write-excel-file). CSV uses Papa Parse, YAML uses js-yaml, and XML uses fast-xml-parser. ZIP downloads use fflate.

## Credits

Icons by [kerismaker](https://www.flaticon.com/authors/kerismaker) from [Flaticon](https://www.flaticon.com/free-icon/convert_7515562).
