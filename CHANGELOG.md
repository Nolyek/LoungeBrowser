# Changelog

## 1.6.0 (not released yet)

### Added

- **Picture in picture.** Turn on the **Picture in Picture** switch in Quick Access (or in the Options menu, Start), and leaving the browser floats the tab you were on in a small window over everything else, games included. The video keeps playing without reloading. Opening the browser puts the tab back; with the switch off, tabs only show in the browser. Quick Access sets where it sits, its size and its distance from the edge, expands it to almost the whole screen, and plays or pauses it. The picture sits in a rounded frame with a shadow, and moves out of the way of Steam's menu, Quick Access and the keyboard. Based on Ross Squires's decky-pip, which is no longer maintained, with ideas from Fofer's and JDLKMR's forks for the new Steam client and Steam Machine screens.
- **Fullscreen and mute.** Click the right stick (R3) to make the page's video fill the tab, and again to put the page back; click the left stick (L3) to mute or unmute the page. Both are also in the Options menu (Start), and on the floating tab's remote in Quick Access. Fullscreen presses F, so the site's own player goes fullscreen and lays itself out; a site that doesn't take F gets its video made fullscreen directly. While a video is fullscreen, B leaves fullscreen first, and the D-pad left and right skip back and forward 10 seconds.
- **A remote for the floating tab.** Quick Access has icon buttons laid out like a remote (back 10 seconds, play / pause, forward 10 seconds, then mute, fullscreen and back to the browser) that show what they'd do. A floating tab shows its video fullscreen, so the picture is just the video, and opening the browser puts the page back. There's also a volume slider (as a share of the page's own) and **Mute Floating Tabs**, off at first. The page gets its own volume, sound and layout back in the browser.
- **A clean start after updating.** The first time a new version loads, it restarts Steam once, after a notification, so nothing from the old version is left running, such as tabs it opened. It waits while a game is running, and doesn't happen on a fresh install.
- **Update notifications.** A new release now shows up the way store plugins' updates do: as a notification you can select to update, a badge on the plugin in Quick Access, and an **Update** button in Decky's plugin list. The plugin checks a minute after Steam starts and every six hours after, without having to open its panel. Decky's own notification setting and freezing the plugin both apply.

### Changed

- Web Browser Plus is now called **Lounge Browser**. Decky and its folders keep the old name, `WebBrowserPlus`, so updating from 1.5.1 works as before and your settings stay where they are.
- The GitHub repository is now [Nolyek/LoungeBrowser](https://github.com/Nolyek/LoungeBrowser). The old address still leads there, and earlier versions find updates through it.

## 1.5.1 (2026-12-23)

### Fixes

- Select focuses the address bar again after the plugin was installed or updated from Decky's settings. The address bar is set up again when the browser opens if that failed while the plugin loaded.
- The Browser and Steamcord menu entries come back on their own if the shared menu gave up looking for Steam's menu, which could happen when Decky reloaded every plugin while its settings were open.
- A on a website's text box opens the keyboard again after B closed it, also when R5 / L5 reached the text box from the tab bar.
- R5 / L5 move to the next / previous link again. The keys now go straight to the page, not to whatever part of Steam has focus.

### Changed

- Tabs look like browser tabs: lined up from the left next to the LB icon, rounded at the top, with the selected tab lighter and a blue line on the focused one, and clear of the L1 / R1 icons.
- The Steam menu entry now uses Steamcord's shared menu module, so Browser sits next to Steamcord and the two plugins don't patch the menu separately. It still shows the tab count and glows while the browser is open. Its position follows Steamcord's menu position setting, so the browser's own Menu Position setting and the menu entry's Kill Browser button are gone (Kill Browser is still in Quick Access).

## 1.5.0

First version of the Web Browser Plus fork, based on Lexodeus's 1.4.3-4.

### Added

- An **Open Browser** button in Quick Access that shows how many tabs are open.
- An **Update** button in Quick Access when there's a new release.
- **Add to Default Tabs** asks first, and won't add a page twice.
- The address bar follows links and tab switches.

### Fixes

- The browser opens even if Steam loaded the plugin before its own window was ready.
- The first-run warning and QR code windows are no longer blank (by GeorgeElRaed).
- L4 no longer fails on a tab with nothing to go back to.
- The footer names the right buttons for L4, R4, L5 and R5.

## 1.4.3-4 (2026-12-21)

### Fixes

- The browser opens again on the new Steam client (SteamOS 3.9.8, Decky 4), where it crashed with an error page.
- The on-screen keyboard no longer opens hidden behind the page with the Transparent Keyboard theme.
- Browser tabs stay connected on Decky 4 instead of dropping and reconnecting every 5 seconds.

## 1.4.3-3 (2026-10-18)

- The Menu Position numbers now match where Browser appears in the Steam menu, counting other plugins' entries and skipping entries a theme hides.

### Fixes

- The browser works again on Decky Loader 3.3.0, where its settings, favourites and history stopped loading.
- The Browser entry lands in the right place alongside Spotify and Discord with themes that hide menu entries, wherever it's placed.
- When Spotify or Discord is set to the same menu position as Browser, Browser keeps its spot and theirs goes right below it.
- After Web Browser reloads or updates, the Browser entry goes straight to your chosen menu position instead of starting in the default one.

## 1.4.3-2 (2026-10-16)

### Fixes

- The Browser, Spotify and Discord entries in the Steam menu now always appear in the same order, so CSS Loader themes that hide menu entries (like Main Menu Hide Tabs) hide the right one.
- Reloading the Web Browser plugin no longer removes other plugins' entries from the Steam menu.

## 1.4.3-1 (2026-10-16)

### Fixes

- The Browser entry in the Steam menu now stays in the position you chose, even when games are running.
- The top of the screen no longer turns into a black bar of error text after opening the browser on the latest SteamOS, and the browser's address bar works again.
- Tapping a text box that a page has already selected, like Google's search box, now brings up the on-screen keyboard.
- The on-screen keyboard is no longer hidden behind web pages when using a keyboard theme such as CSS Loader's Transparent Keyboard.
