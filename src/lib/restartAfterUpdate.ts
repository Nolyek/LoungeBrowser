import { Router, sleep, Toaster } from 'decky-frontend-lib'
import { settingsManager } from '../classes/SettingsManager'
import { pluginName } from '../init'
import { logN, warnN } from './log'

// Filled in by rollup.config.js
declare const __PLUGIN_VERSION__: string

/** Steam's own browser storage keeps this across restarts, so even if saving settings misbehaves Steam restarts only once */
const RESTARTED_KEY = 'LoungeBrowser.restartedForVersion'
const NOTICE_MS = 5000
const GAME_CHECK_MS = 10 * 1000

const restartSteam = () => {
    // What Decky's Restart Steam button and Steam's own power menu do
    ;(window as any).SteamClient?.User?.StartRestart?.(false)
}

/**
 * Decky swaps in a new version without restarting Steam, which leaves what the old version set up behind: its open
 * tabs, patches and menu entries. Reloading only Steam's interface wasn't enough, so the first time a new version loads,
 * restart Steam once so it starts clean. Not on a fresh install, and never during a game, which a restart would close.
 * Returns a function that cancels a restart still waiting.
 */
export const restartAfterUpdate = (toaster: Toaster | undefined) => {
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
            warnN('Updates', "Couldn't save the version, so Steam won't restart after this update")
            return
        }
        try {
            if (localStorage.getItem(RESTARTED_KEY) === __PLUGIN_VERSION__) return
        } catch { }

        if (Router.MainRunningApp) {
            toaster?.toast({ title: pluginName, body: `Updated to ${__PLUGIN_VERSION__}. Steam will restart when you quit your game.` })
            while (!cancelled && Router.MainRunningApp) await sleep(GAME_CHECK_MS)
            if (cancelled) return
        }

        toaster?.toast({ title: pluginName, body: `Updated to ${__PLUGIN_VERSION__}. Restarting Steam to finish…` })
        await sleep(NOTICE_MS)
        if (cancelled || Router.MainRunningApp) return
        try {
            localStorage.setItem(RESTARTED_KEY, __PLUGIN_VERSION__)
            // Not stored means it could happen again on every load, so don't restart at all
            if (localStorage.getItem(RESTARTED_KEY) !== __PLUGIN_VERSION__) return
        } catch {
            return
        }
        logN('Updates', `Restarting Steam after updating from ${previous ?? 'a version before 1.6.0'} to ${__PLUGIN_VERSION__}`)
        restartSteam()
    })()
    return () => { cancelled = true }
}
