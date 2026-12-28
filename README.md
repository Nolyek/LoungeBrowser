<h1 align="center">Lounge Browser</h1>

<div align="center">A tabbed web browser for Steam's Game Mode, with picture in picture, made for the Steam Machine and Steam Controller and still at home on the Steam Deck.</div>
<br>

Lounge Browser is a [Decky Loader](https://decky.xyz/) plugin. It opens a full browser inside Steam, with tabs, an address bar, favorites and controller shortcuts, so you can look up a guide, watch a video or check a site without leaving Game Mode. Any tab can float over your game in a picture-in-picture window.

It started as a fork of Jesse Bofill's [Web Browser](https://github.com/jessebofill/DeckWebBrowser) plugin. That plugin stopped working on the new Steam client. This fork keeps it working there and adds features of its own.

> **Before you install**
> - **Most of this fork's changes were written with AI help.** Decky's plugin store doesn't accept AI-written code, so Lounge Browser isn't in the store: you install it from a link (see [Installing](#installing)).
> - It can't run alongside the original Web Browser plugin. Uninstall that one first.
> - The browser is Steam's built-in Chromium (CEF), which is often behind on security fixes. Be careful on sites you don't trust.

## What's different from the original

- **Picture in picture:** float any tab in a small window over your game, and keep watching while you play. See [Picture in picture](#picture-in-picture).
- **Works on the new Steam client** (SteamOS 3.9.8 and later, Decky 4), where the original crashes with an error page or stops loading its settings.
- **Built for the Steam Controller on a TV.** R5 / L5 jump between links and A follows them, the D-pad scrolls, A on a text box brings up the keyboard, and Select goes straight to the address bar.
- **Shares a Steam menu entry module with [Steamcord](https://github.com/Necrosiak/Steamcord)**, so the two plugins' entries sit together and don't fight over the menu. The entry shows how many tabs are open and glows while the browser runs.
- **Browser-style tabs**, lined up from the left, with the selected tab lighter and the focused tab underlined.
- **Update notifications like a store plugin's.** A new release shows up in Steam's notifications, as a badge on the plugin in Quick Access, and as an **Update** button in Decky's plugin list, even though the plugin isn't in Decky's store.
- **Quick Access shortcuts:** an **Open Browser** button that shows how many tabs are open, and **Add to Default Tabs**, which asks first and won't add a page twice.
- The address bar follows links and tab switches.

The full list is in [CHANGELOG.md](CHANGELOG.md).

## Installing

You need [Decky Loader](https://decky.xyz/).

1. **Uninstall the original Web Browser plugin**, if you have it. Both use the same page inside Steam.
2. In Decky's settings, turn on **Developer mode**.
3. On Decky's **Developer** tab, under **Install Plugin from URL**, enter:
   ```
   https://github.com/Nolyek/LoungeBrowser/releases/latest/download/WebBrowserPlus.zip
   ```
   and press **Install**.

After that, the plugin tells you about new versions the way Decky does for its store plugins:

- a notification when a new version comes out (select it to update), once per version
- a badge on the plugin's icon in Quick Access, and an **Update** button in Decky's plugin list (Decky's **Update all** includes it)
- an **Update** button at the top of the plugin's own Quick Access panel

After an update installs, the plugin restarts Steam once, a few seconds after a notification, so the new version starts clean instead of on top of what the old one left behind. If a game is running, it waits until you quit.

It checks a minute after Steam starts, then at most every six hours. Decky's **Notifications > Plugin updates** setting turns the notification off, and freezing the plugin in Decky's plugin list hides its updates there.

Until version 1.6.0 the plugin was called Web Browser Plus, and this repository was `Nolyek/DeckWebBrowser`. The zip, Decky and the plugin's folders still use the old plugin name (`WebBrowserPlus`), and GitHub sends the old repository address here, so earlier versions update as usual.

### Keeping your settings from the original

Your home page, default tabs and favorites from the original plugin can come along. Run this in Desktop Mode (or over SSH) **before** you open Lounge Browser for the first time:

```bash
sudo cp -aT ~/homebrew/settings/DeckWebBrowser ~/homebrew/settings/WebBrowserPlus
sudo systemctl restart plugin_loader
```

## Using it

Open the browser from **Browser** in the Steam menu, or with **Open Browser** in the plugin's Quick Access panel. It starts with your default tabs, and after that goes back to the tabs you have open.

- **Tabs:** keep as many as you like. Each stays loaded while you're elsewhere in Steam, so music and videos keep playing while you game.
- **Address bar:** Steam's own bar at the top of the screen. Type a web address to go there, or anything else to search with your chosen search engine (Google, Bing, Yahoo, or a custom search address).
- **Favorites:** save pages from the **Options** menu (Start), in folders as deep as you like.
- **Home page and default tabs:** the home page opens in each new tab, and the default tabs open every time the browser starts. Set them from the Options menu and change them in Quick Access.
- **Microphone:** a page that asks for the microphone shows a prompt first. Permission resets every time the page loads, on purpose. If a site says the microphone is blocked without asking, reload the page.
- **Inspect:** the Options menu opens Chromium's developer tools for the current tab.
- **Closing it:** **Kill Browser** in Quick Access, or in the Options menu, closes every tab.

### Picture in picture

Float a tab over everything else in Steam, games included, to keep a video, stream or guide in view while you play.

- **Turn it on** with the **Picture in Picture** switch in the plugin's Quick Access panel, or **Turn On Picture in Picture** in the Options menu (Start). It's off at first.
- **While it's on,** leaving the browser floats the tab you were on in a small window, and it keeps playing. Opening the browser, however you get there, puts the tab back in its place. Leave again and it floats again.
- **While it's off,** tabs only show in the browser, as they always have. Turning it off while a tab floats puts the tab back in the browser without opening it.
- **Adjust it** in the same Quick Access panel:
  - **Volume**, as a share of the page's own, to keep it under your game's
  - **Mute Floating Tabs** (off at first): tabs are muted while they float and get their sound back in the browser
  - **Position** (eight spots around the edge), **Size** and **Margin** (how far it sits from the edge)
  - while a tab floats, a remote: back 10 seconds, play / pause and forward 10 seconds on top, then mute, fullscreen and back to the browser. Its buttons show what they'd do, such as pause while the video plays.
  - **Expand** to fill almost the whole screen. Fullscreen is on the remote only while the picture is expanded.

  A floating tab shows its video fullscreen, so the picture is just the video. Opening the browser puts the page back as it was.

The picture sits in a rounded frame with a soft shadow, so it reads as floating above the game or Steam, and moves aside for Steam's menu, Quick Access and the on-screen keyboard. You can't click or type in it; open the browser for that. Video with DRM, as on Netflix or Disney+, often won't play in Steam's browser, in or out of the picture. Only one tab floats at a time, and closing that tab or killing the browser ends it.

### Controls

| Button | What it does |
|---|---|
| <picture><source media="(prefers-color-scheme: dark)" srcset="assets/button-icons/a-light.svg"><img height="16px" alt="A" src="assets/button-icons/a-dark.svg"></picture> | Follow the highlighted link, or open the keyboard on a text box |
| <picture><source media="(prefers-color-scheme: dark)" srcset="assets/button-icons/b-light.svg"><img height="16px" alt="B" src="assets/button-icons/b-dark.svg"></picture> | From the page, go up to the tab bar; from the tab bar, leave the browser (tabs stay open) |
| <picture><source media="(prefers-color-scheme: dark)" srcset="assets/button-icons/x-light.svg"><img height="16px" alt="X" src="assets/button-icons/x-dark.svg"></picture> | Close tab |
| <picture><source media="(prefers-color-scheme: dark)" srcset="assets/button-icons/y-light.svg"><img height="16px" alt="Y" src="assets/button-icons/y-dark.svg"></picture> | New tab |
| <picture><source media="(prefers-color-scheme: dark)" srcset="assets/button-icons/l1-light.svg"><img height="16px" alt="LB" src="assets/button-icons/l1-dark.svg"></picture> <picture><source media="(prefers-color-scheme: dark)" srcset="assets/button-icons/r1-light.svg"><img height="16px" alt="RB" src="assets/button-icons/r1-dark.svg"></picture> | Previous / next tab |
| <picture><source media="(prefers-color-scheme: dark)" srcset="assets/button-icons/l5-light.svg"><img height="16px" alt="L5" src="assets/button-icons/l5-dark.svg"></picture> <picture><source media="(prefers-color-scheme: dark)" srcset="assets/button-icons/r5-light.svg"><img height="16px" alt="R5" src="assets/button-icons/r5-dark.svg"></picture> | Previous / next link or button on the page |
| <picture><source media="(prefers-color-scheme: dark)" srcset="assets/button-icons/l4-light.svg"><img height="16px" alt="L4" src="assets/button-icons/l4-dark.svg"></picture> <picture><source media="(prefers-color-scheme: dark)" srcset="assets/button-icons/r4-light.svg"><img height="16px" alt="R4" src="assets/button-icons/r4-dark.svg"></picture> | Page back / forward |
| <picture><source media="(prefers-color-scheme: dark)" srcset="assets/button-icons/dpad_up-light.svg"><img height="16px" alt="D-pad up" src="assets/button-icons/dpad_up-dark.svg"></picture> <picture><source media="(prefers-color-scheme: dark)" srcset="assets/button-icons/dpad_down-light.svg"><img height="16px" alt="D-pad down" src="assets/button-icons/dpad_down-dark.svg"></picture> | Scroll a screen up / down (Page Up / Page Down) |
| <picture><source media="(prefers-color-scheme: dark)" srcset="assets/button-icons/dpad_left-light.svg"><img height="16px" alt="D-pad left" src="assets/button-icons/dpad_left-dark.svg"></picture> <picture><source media="(prefers-color-scheme: dark)" srcset="assets/button-icons/dpad_right-light.svg"><img height="16px" alt="D-pad right" src="assets/button-icons/dpad_right-dark.svg"></picture> | Left / right arrow keys |
| <picture><source media="(prefers-color-scheme: dark)" srcset="assets/button-icons/r3-light.svg"><img height="16px" alt="R3 (right stick click)" src="assets/button-icons/r3-dark.svg"></picture> | Make the video fullscreen in the tab, or leave fullscreen. While it's fullscreen, B leaves fullscreen and the D-pad left / right skips back / forward 10 seconds |
| <picture><source media="(prefers-color-scheme: dark)" srcset="assets/button-icons/l3-light.svg"><img height="16px" alt="L3 (left stick click)" src="assets/button-icons/l3-dark.svg"></picture> | Mute or unmute the page |
| <picture><source media="(prefers-color-scheme: dark)" srcset="assets/button-icons/select-light.svg"><img height="16px" alt="Select" src="assets/button-icons/select-dark.svg"></picture> | Go to the address bar, with the keyboard open |
| <picture><source media="(prefers-color-scheme: dark)" srcset="assets/button-icons/start-light.svg"><img height="16px" alt="Start" src="assets/button-icons/start-dark.svg"></picture> | Options menu: home, refresh, fullscreen video, mute, picture in picture, favorites, home page, default tabs, inspect |

The trackpad or a mouse works as a pointer too. Steam's own pages, such as the Steam Store, take the controller themselves: the D-pad and A go to them, and the other buttons still work as above.

## If something goes wrong

- **The browser or its menu entry doesn't appear:** restart Decky (or the Steam Machine). A missing menu entry usually comes back by itself within 30 seconds.
- **Logs:** on the Steam Machine or Deck, `ls -t ~/homebrew/logs/WebBrowserPlus/`, or `journalctl -u plugin_loader -n 100`.
- **Bugs and ideas:** open an issue on [this repository](https://github.com/Nolyek/LoungeBrowser/issues), not on the original plugin's.

## Credits

- **Jesse Bofill** wrote the original [Web Browser](https://github.com/jessebofill/DeckWebBrowser) plugin, which this is built on. You can support them on [Ko-fi](https://ko-fi.com/jessebofill).
- **[Lexodeus](https://github.com/Lexodeus/DeckWebBrowser)** made the fixes for the new Steam client that this fork started from (1.4.3-4).
- **GeorgeElRaed** fixed the blank first-run warning and QR code windows ([pull request #44](https://github.com/jessebofill/DeckWebBrowser/pull/44)).
- **Necrosiak** wrote the shared Steam menu module from [Steamcord](https://github.com/Necrosiak/Steamcord).
- **JDLKMR**'s fork, [Decky-Picture-in-Picture](https://github.com/JDLKMR/Decky-Picture-in-Picture), showed how to find Steam's composition and keyboard on the new client.
- **Ross Squires** made [decky-pip](https://github.com/rossimo/decky-pip), the picture-in-picture plugin that this fork's picture in picture is based on. It's no longer maintained. **Fofer**'s fork, [decky-steam-pip](https://github.com/Fofer/decky-steam-pip), showed how to size the picture on a Steam Machine.

## License

Lounge Browser is licensed under GPL-3.0, like the original: see [LICENSE](LICENSE).

The shared Steam menu module (`src/steamMenu.tsx`) comes from Steamcord and is under the BSD-3-Clause license: see [LICENSES/Steamcord-BSD-3-Clause.txt](LICENSES/Steamcord-BSD-3-Clause.txt).

The picture-in-picture placement (`src/components/PictureInPicture.tsx`) and Steam composition lookup (`src/lib/uiComposition.ts`) are adapted from decky-pip, also under the BSD-3-Clause license: see [LICENSES/decky-pip-BSD-3-Clause.txt](LICENSES/decky-pip-BSD-3-Clause.txt).

## Building and releasing

```bash
npx pnpm@9 install --frozen-lockfile
npx pnpm@9 run build
bash scripts/package.sh      # makes out/WebBrowserPlus.zip
```

To release, change `version` in `package.json`, add the changes to `CHANGELOG.md`, commit, and push a matching tag, such as `git tag v1.5.1 && git push origin v1.5.1`. GitHub builds the plugin and attaches the zip to a new release. A tag with a hyphen, such as `v1.6.0-rc.1`, becomes a pre-release: the install link and the Update button skip it, and testers install it from `.../releases/download/v1.6.0-rc.1/WebBrowserPlus.zip`.

Versions built before the repository was renamed look for updates under its old name, `Nolyek/DeckWebBrowser`, and reach this repository through GitHub's redirect. Never create a new repository with an old name: that ends the redirect, and those versions stop finding updates. The release workflow runs `scripts/check-update-path.sh` to check that they still find each release; add the current name to the list in that script before any future rename.

Please don't send this fork's code to the original plugin or to Lexodeus's: because of the AI-written code, it could get their plugin turned away from Decky's store.
