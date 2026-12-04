<div align="center">

<img src=".github/assets/banner.jpg" alt="argon: a floating command palette for Helium" width="100%">

<br>

[![Version](https://img.shields.io/github/v/release/chengxii-lii/argon?style=flat-square&color=3450d1&label=version)](https://github.com/chengxii-lii/argon/releases/latest)
[![Made for Helium](https://img.shields.io/badge/made%20for-Helium-3450d1?style=flat-square)](https://helium.computer)
[![License: MIT](https://img.shields.io/badge/license-MIT-3450d1?style=flat-square)](LICENSE)

**Alt+Space toggles a floating command palette on the page you're on.**<br>
Your open tabs first, then bookmarks, !bang/search suggestions and browsing history.

</div>

<br>

<img src=".github/assets/demo.gif" alt="argon in action: opening the floating palette, typing a search, Tab through suggestions, and a !yt bang" width="100%">

<br>

<table>
<tr>
<td width="50%" valign="top">
<img src=".github/assets/hero.jpg" alt="Typing 'how to c' lists matching open tabs, bookmarks and history"><br>
<b>Open tabs first.</b> Find an open page by title or URL and switch to it; bookmarks and history follow.
</td>
<td width="50%" valign="top">
<img src=".github/assets/bangs.jpg" alt="'!yt lofi' searches YouTube, with YouTube suggestions"><br>
<b>Every Helium !bang.</b> All 13,000+ from Helium's own list, first or last, with suggestions from the bang's site.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src=".github/assets/tabs.jpg" alt="Typing 'argon' finds open tabs, marked Tab, with Switch to Tab on the selected one"><br>
<b>Your open tabs.</b> Pages you have open switch instead of opening twice.
</td>
<td width="50%" valign="top">
<img src=".github/assets/commands.jpg" alt="Typing '>' lists commands like Pin Tab, Duplicate Tab and Mute Tab"><br>
<b>Commands.</b> Type <code>&gt;</code> or <code>-</code> to pin, mute, duplicate, copy the link, reopen a closed tab and more.
</td>
</tr>
</table>

**Also:** a calculator (Enter copies the answer) · Helium's normal New Tab page stays on Ctrl+T · Ctrl+W that never closes a pinned tab or your last one · light and dark mode · no tracking.

## Install

1. Download **argon.zip** from the [latest release](https://github.com/chengxii-lii/argon/releases/latest), unzip it, and load the folder at `chrome://extensions` (**Developer mode** → **Load unpacked**).
2. At `chrome://extensions/shortcuts`, set **Toggle the floating palette** to <kbd>Alt</kbd> <kbd>Space</kbd>, and optionally **Close tab** to <kbd>Ctrl</kbd> <kbd>W</kbd>. Ctrl+T remains Helium's normal New Tab shortcut.

On Linux, a desktop environment or window manager commonly reserves <kbd>Alt</kbd> <kbd>Space</kbd> for a window menu or moving a window. If Chromium does not accept it or the desktop intercepts it, choose another free shortcut on that same page, such as <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>Space</kbd>. Argon cannot override a shortcut consumed by the desktop.

Works in any Chromium browser; made for [Helium](https://helium.computer).

## Keys

| Key | Does |
| :-- | :-- |
| <kbd>Tab</kbd> / <kbd>Shift</kbd> <kbd>Tab</kbd> | Cycle suggestions |
| <kbd>Enter</kbd> · <kbd>Shift</kbd> <kbd>Enter</kbd> · <kbd>Ctrl</kbd> <kbd>Enter</kbd> | Open in a new tab · this tab · a background tab |
| <kbd>Alt</kbd> <kbd>Enter</kbd> | Search Google for exactly what you typed |
| <kbd>Shift</kbd> <kbd>Delete</kbd> | Forget a past search or page |
| <kbd>&gt;</kbd> or <kbd>-</kbd> | Commands |

<details>
<summary><b>How it works</b></summary>
<br>

- **On the page itself.** A closed shadow root in the browser's top layer: pages can't restyle it, it sits above fullscreen video, and it hears keys before the page does.
- **Independent shortcut.** The extension command toggles only the floating palette. It does not create a tab or navigate the current page.
- **Restricted pages.** Browser pages, the Web Store and some built-in viewers cannot host extensions; Argon leaves them unchanged and does not open a fallback tab.
- **Native New Tab.** The manifest has no New Tab override, so Ctrl+T is handled by Helium.
- **Bangs, the Helium way**, following [Helium's own patch](https://github.com/imputnet/helium/blob/main/patches/helium/core/add-native-bangs.patch).

</details>

<details>
<summary><b>Privacy</b></summary>
<br>

No analytics, accounts or servers. Your history never leaves your browser. argon only fetches Google's suggestions for what you type (`suggestqueries.google.com`) and Helium's public bang list every few days (`services.helium.imput.net`).

</details>

<details>
<summary><b>Development</b></summary>
<br>

No build step: the folder *is* the extension. Scripts need Node 22+ and Helium (or set `BROWSER=/path/to/chromium`).

```bash
npm test         # browser regression checks
npm run bangs    # refresh Helium's bang list
npm run art      # re-render the README art
```

</details>

<sub>Thanks to [Helium](https://github.com/imputnet/helium) and [Kagi](https://github.com/kagisearch/bangs) for the bangs, [ShaderGradient](https://shadergradient.co) for the gradients, and [Geist](https://vercel.com/font) (OFL) for the new tab's font. MIT licensed.</sub>
