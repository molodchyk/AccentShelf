# AccentShelf

**Find a character and put it where you are writing.** Keep Spanish next to German, Vietnamese next to punctuation, or whatever two sets you use most. The first row is yours for favorites.

[Download the offline preview](https://github.com/molodchyk/AccentShelf/releases/latest/download/AccentShelf.html) · [Releases](https://github.com/molodchyk/AccentShelf/releases) · [Privacy](PRIVACY.md) · [Report a problem](https://github.com/molodchyk/AccentShelf/issues)

![AccentShelf showing Spanish, German and favorites in the same popup](store-listing/chrome-web-store/media/screenshots/en/01-shelf.png)

## First minute

1. Open AccentShelf from the Chrome toolbar. For example, choose **Spanish** for one row and **German** for the other. Click the row name to choose a different set. **Aa** switches case.
2. In **Copy**, select a key and paste into any app. This replaces the contents of your clipboard. The picker never reads it.
3. For **Insert**, first place your cursor in a regular text field on a webpage. Open AccentShelf, choose Insert, then choose a character. A selection can be replaced. Use the site’s usual Undo command if necessary.
4. To keep a character, Shift-click its key or select it with the arrow keys and press the star. **Edit** opens the reorder and remove controls. You can keep up to 48 favorites. Press 1–8 on **My shelf** to use the first eight when the search field is empty and unfocused.
5. The gear opens language, appearance and history controls. **Recent** can hold up to 40 distinct characters. Clear the list or switch it off to erase it.

Free, offline and open source. No account, advertisements, subscription or usage analytics.

## Searching

| Enter | Find |
| --- | --- |
| `n` or `N` | Accented forms in the requested case first |
| `n~`, `e'`, `u"` | ñ, é, ü |
| `1/2`, `->`, `+/-`, `...` | ½, →, ±, … |
| `español`, `Deutsch`, `tiếng Việt` | The corresponding letter set |
| `degree`, `arrow`, `check` | Common symbols by name |
| `U+00F1`, `0xF1`, `&#241;` | ñ by code point |

Type directly, or press **/** to focus search. Use the arrows to select and **Enter** to copy or insert. **Escape** clears the search or closes the open view. Chrome suggests **Alt+Shift+U** on Windows and Linux or **Control+Shift+U** on macOS to open the picker. If the combination is taken, assign another one under `chrome://extensions/shortcuts`.

The catalog includes 35 letter sets, 13 symbol groups and a searchable selection of 8,921 named characters from Unicode 17. It covers common writing, study and math needs. It does not cover every code point, multi-character emoji sequence, writing system or combining mark. Font support varies. The inspector and Unicode names are in English. The controls and common search terms also support German, Spanish, French, Italian, Brazilian Portuguese, Ukrainian, Vietnamese, Polish and Turkish.

## Where Insert works

Try a text input, textarea or simple editable HTML field. Standard text fields in an open shadow root or same-origin frame can also work. Choose **Copy** for a desktop app, a PDF viewer, a browser page, a protected frame or an editor that handles text in its own way. Password inputs and some sensitive autocomplete fields are skipped. This is a picker for ordinary text. Keep secrets out of it.

Starting in 1.0.1, Insert first proposes the edit with a cancelable `beforeinput` event. If the editor cancels it, changes the caret, or handles the input itself, AccentShelf stops. An Insert result confirms that the browser reported the expected edit event. A site may still transform or discard it. If Chrome cannot confirm the edit, check the text before copying and pasting. The picker never retries insertion automatically.

## Storage and access

The [manifest](manifest.json) requests three permissions.

- **activeTab** gives temporary access after you invoke the extension, so Insert can address the current tab.
- **scripting** runs the [local insertion function](src/insert.js) once when you pick a character in Insert. No persistent content script or blanket site permission is used.
- **storage** keeps your chosen rows, capitalization, favorites, mode, interface language, appearance and optional recent changes under `chrome.storage.local["shelf.v1"]` in the current Chrome profile. The [worker](src/worker.js) merges changes in order, checks stored values, and recognizes a repeated operation after an interrupted save. The popup shows a retry option on failure. Search text stays in memory.

You can inspect the saved choices by reopening the picker in the same profile. They remain through updates with the same extension ID. Removing the extension clears Chrome’s copy. An optional [feedback page](https://molodchyk.com/extensions/uninstall/#product=accentshelf&source=chrome&version=1.0.1&lang=en) opens on removal. No response is sent unless you submit the form. See the [privacy policy](PRIVACY.md).

## Try a release locally

- For the standalone preview, download **AccentShelf.html** from [Releases](https://github.com/molodchyk/AccentShelf/releases/latest) and open it in a current desktop Chromium browser. Copy works locally. Insert changes a sample word in the preview. It has no access to another tab. The preview keeps its own settings in IndexedDB, database `AccentShelf offline`, object store `picker`, key `shelf.v1`. The two versions do not exchange data.
- For the Chrome extension, extract the release ZIP to a stable folder. On `chrome://extensions` in a test profile, enable developer mode and use **Load unpacked** on the extracted folder containing `manifest.json`. Chrome 120 or later is required. An unpacked copy does not receive updates from the store.

## Build and verify

Use Node.js 22.15 or later and npm. The pinned development packages and fonts come from the npm registry. The normal build reads the checked-in catalog and icons. It uses no remote scripts or data during extension use.

```sh
npm ci --ignore-scripts
npm run package
```

This runs unit tests and creates `build/chrome`, `dist/accentshelf-1.0.1.zip`, `dist/AccentShelf.html` and `dist/SHA256SUMS.txt`. The [build script](scripts/build.mjs) checks the ZIP contents, CRCs and individual files. It writes the package inventory to `build/checks/package.json`. Only explicitly listed runtime files are included. Keep other files out of the unpacked build folder.

```sh
npx playwright install chromium
npm run test:all
npm run test:media
```

The browser tests use separate Playwright profiles and synthetic pages. The toolbar tests use Chromium’s extension test API within a temporary pipe-connected browser. They exercise real browser actions, clipboard, undo and field behavior, including editors that cancel or handle their own changes. The restart test retains a disposable test profile in the system temporary directory. Screenshots and reports go to `output/browser` unless `ACCENTSHELF_OUTPUT` is set. The optional `npm run test:feedback` removes only the test installation in a separate disposable browser. It opens the public feedback page and blocks all writes and third-party requests.

To reproduce the listing panels, run `npm run media` after building, or `node scripts/media.mjs en --promo` for one locale and both promotional tiles. Captures use the packaged popup. Font fallback can vary across operating systems. Media is separate from the extension.

## Sources and license

[GPL-3.0-only](LICENSE). The package also includes the font and icon licenses and the [Unicode data license](data/UNICODE-LICENSE.txt) in `THIRD-PARTY-NOTICES.txt`. Typefaces are [Inter](https://rsms.me/inter/) and [Source Serif 4](https://github.com/adobe-fonts/source-serif), distributed by Fontsource. The controls use [Lucide](https://lucide.dev/). The original é mark was created with image generation, then prepared at toolbar and store sizes by [the icon script](scripts/icons.mjs).

To reproduce the name index, download [UnicodeData.txt from Unicode 17.0.0](https://www.unicode.org/Public/17.0.0/ucd/UnicodeData.txt) and run `node scripts/unicode.mjs path/to/UnicodeData.txt`. The script verifies its checksum before extracting the supported ranges.

Please use invented examples in [public issues](https://github.com/molodchyk/AccentShelf/issues). Include your Chrome version, platform, mode, a sample character and the type of text field. Leave out private documents, pasted text, personal URLs and credentials.
