import { Router, sleep, Toaster } from 'decky-frontend-lib'
import { settingsManager } from '../classes/SettingsManager'
import { pluginName } from '../init'
import { logN, warnN } from './log'

// Filled in by rollup.config.js
declare const __PLUGIN_VERSION__: string

/** Steam's own browser storage keeps this across reloads, so even if saving settings misbehaves Steam reloads only once */
const RELOADED_KEY = 'LoungeBrowser.reloadedForVersion'
const NOTICE_MS = 4000
const GAME_CHECK_MS = 10 * 1000

const reloadSteamInterface = () => {
    // How Decky reloads Steam's interface when it restarts: only the interface, not Steam or a running game
    ;(window as any).SteamClient?.Browser?.RestartJSContext?.()
}

/**
 * Decky swaps in a new version without reloading Steam, which leaves what the old version set up behind: its open
 * tabs, patches and menu entries. The first time a new version loads, reload Steam's interface once so it starts clean,
 * as it would after Steam restarts. Not on a fresh install, and not during a game.
 * Returns a function that cancels a reload still waiting.
 */
export const reloadAfterUpdate = (toaster: Toaster | undefined) => {
    let cancelled = false
    ;(async () => {
        await settingsManager.settingsLoad
        if (cancelled || !settingsManager.settingsLoaded) return
        const previous = settingsManager.settings.lastVersion
        if (previous === __PLUGIN_VERSION__) return

        // Before 1.6.0 nothing was recorded, so a version that had settings saved is an update from one of those
        const updated = settingsManager.hadSettings
        let saved = false
        try {
            saved = !!(await settingsManager.setSetting('lastVersion', __PLUGIN_VERSION__))?.success
        } catch { }
        if (!updated || cancelled) return
        if (!saved) {
            warnN('Updates', "Couldn't save the version, so Steam's interface won't reload after this update")
            return
        }
        try {
            if (localStorage.getItem(RELOADED_KEY) === __PLUGIN_VERSION__) return
        } catch { }

        if (Router.MainRunningApp) {
            toaster?.toast({ title: pluginName, body: `Updated to ${__PLUGIN_VERSION__}. Steam's interface will reload when you quit your game.` })
            while (!cancelled && Router.MainRunningApp) await sleep(GAME_CHECK_MS)
            if (cancelled) return
        }

        toaster?.toast({ title: pluginName, body: `Updated to ${__PLUGIN_VERSION__}. Reloading Steam's interface…` })
        await sleep(NOTICE_MS)
        if (cancelled || Router.MainRunningApp) return
        try {
            localStorage.setItem(RELOADED_KEY, __PLUGIN_VERSION__)
            // Not stored means it could happen again on every load, so don't reload at all
            if (localStorage.getItem(RELOADED_KEY) !== __PLUGIN_VERSION__) return
        } catch {
            return
        }
        logN('Updates', `Reloading Steam's interface after updating from ${previous ?? 'a version before 1.6.0'} to ${__PLUGIN_VERSION__}`)
        reloadSteamInterface()
    })()
    return () => { cancelled = true }
}
