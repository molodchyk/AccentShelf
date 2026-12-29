# AccentShelf privacy policy

Versions 1.0.0 and 1.0.1 · Effective 29 December 2026 · [Oleksandr Molodchyk](https://molodchyk.com/#contact)

**AccentShelf works locally.** You can find, copy and insert characters without an account or an internet connection. I receive no records of your searches, chosen characters, clipboard, typing, documents, web addresses or browsing history. The extension includes no analytics, advertising, remote fonts, remote code or tracking identifiers.

## When you use the picker

- **Search** runs against a character list bundled with the extension. The popup uses your search while open. It does not save the query or record your keystrokes on websites.
- **Copy** asks the browser to write the one character you chose to your system clipboard. That replaces the previous clipboard contents. AccentShelf does not read the clipboard. Operating system features such as clipboard history may retain copies independently.
- **Insert** acts on your choice in the open popup. The extension uses Chrome’s temporary active tab access and the tab number to run a short, packaged script in that tab. It checks which field has focus, its type and editing restrictions. It may inspect the position of a selection and the length of the input to respect a character limit or check that the caret has stayed in place. It can reach an open shadow root or a same-origin frame. Starting with version 1.0.1, the destination editor can receive the chosen character as a proposed edit (`beforeinput`), even if the editor cancels it. When the field still accepts the edit, the extension asks Chrome to insert the character at the caret or replace the selection, then checks the input event for that character. Only a success flag comes back. It does not extract the existing text or selection, inspect the page address or keep a script running on the site.
- The destination website can see and process the character you insert, just as it can process what you type or paste. Avoid using Insert for secrets. It skips password inputs and fields marked for one-time codes, passwords, payment cards or WebAuthn. Some sites use custom controls and may change or reject input. When the result is uncertain, check the field before pasting. Copying is a separate choice.

## What stays in your browser

Chrome’s [local extension storage](https://developer.chrome.com/docs/extensions/reference/api/storage) holds up to 48 favorites, the two selected sets and capitalization, mode, language and appearance. By default it also remembers up to 40 distinct characters recently copied or inserted, with no site names, timestamps or surrounding text. These are individual characters, in order of most recent use. For saving, the extension keeps a revision and a short list of random operation IDs so it can safely retry an interrupted update. The IDs never leave your profile.

Remove a favorite with the star. **Recent → Clear** empties the list. Switch off **Settings → Remember recent characters** to erase the list and stop recording future choices. Settings stay in this profile until changed or the extension is removed. AccentShelf does not sync them. The downloadable HTML preview uses its own IndexedDB database with the same controls. Its Insert example changes a sample word in the preview only. Clearing that preview’s browser data removes its settings.

## Optional feedback and support

On removal, Chrome opens an [optional feedback page](https://molodchyk.com/extensions/uninstall/#product=accentshelf&source=chrome&version=1.0.0&lang=en). The part of the address after # contains the product name, browser family, extension version and Chrome interface language. The page uses that information to select the form. It is separate from the initial HTTP request. The hosting service can receive ordinary connection data such as an IP address and browser headers. Close the page to skip feedback. No response is sent automatically.

Only if you submit the form, [Formspree](https://formspree.io/legal/privacy-policy/) processes the reason you choose, optional comments, feature suggestions and reply address, together with the product fields above. Formspree and the email provider process delivery information to get the response to me. I use submissions to understand problems, improve AccentShelf and reply where requested. To ask a privacy question or request feedback deletion, [contact me](https://molodchyk.com/#contact).

[Support issues](https://github.com/molodchyk/AccentShelf/issues) are public on GitHub. Please use fictional examples and leave out passwords, personal details, documents and confidential text.

## Limited use

AccentShelf’s use of information received from Google and Chrome APIs complies with the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), including the [Limited Use requirements](https://developer.chrome.com/docs/webstore/program-policies/limited-use). Data is used only for the character picker and optional feedback described above. I do not sell it, transfer it for unrelated purposes or use it for advertising, credit scoring or lending. Any changes to this policy will be published here with an updated effective date.
