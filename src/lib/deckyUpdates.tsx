import { afterPatch, sleep, Toaster } from 'decky-frontend-lib'
import { FaDownload } from 'react-icons/fa'
import { settingsManager } from '../classes/SettingsManager'
import { PluginIcon } from '../components/native-components/PluginIcon'
import { pluginName } from '../init'
import { warnN } from './log'
import { Update, checkForUpdate, installUpdate } from './updates'

// Filled in by rollup.config.js
declare const __PLUGIN_NAME__: string

/** Long enough for Decky to finish loading plugins and run its own update check after Steam starts */
const FIRST_CHECK_DELAY_MS = 60 * 1000
/** checkForUpdate only asks GitHub once every six hours, so checking more often costs nothing */
const RECHECK_MS = 30 * 60 * 1000

/**
 * Decky's update list is meant for its store, so this plugin isn't in it. Adding our release puts the badge on the
 * plugin's icon in Quick Access and an Update button in Decky's plugin list, which install from the entry's artifact.
 * None of this is Decky's plugin API, so anything missing just means those don't show; the toast and the Update
 * button in this plugin's own panel still do.
 */
const getLoader = (): any => (window as any).DeckyPluginLoader

const isFrozen = (loader: any) => !!loader?.deckyState?.publicState?.()?.frozenPlugins?.includes?.(__PLUGIN_NAME__)

/** Decky's own Notifications > Plugin updates setting */
const deckyAllowsNotifications = (loader: any) => {
    try {
        return loader?.notificationService?.shouldNotify?.('pluginUpdates') ?? true
    } catch {
        return true
    }
}

const addToDeckyUpdates = (loader: any, updates: unknown, update: Update | undefined) => {
    if (!(updates instanceof Map)) return
    if (update && !isFrozen(loader)) updates.set(__PLUGIN_NAME__, { name: update.latest, hash: update.hash, artifact: update.zipUrl })
    else updates.delete(__PLUGIN_NAME__)
}

/** Shows Decky this plugin's updates and announces new ones. Returns a function that undoes it. */
export const registerDeckyUpdates = (toaster: Toaster | undefined) => {
    let unloaded = false
    let found: Update | undefined
    let patch: { unpatch: () => void } | undefined

    const loader = getLoader()
    if (typeof loader?.checkPluginUpdates === 'function') {
        try {
            // Decky replaces its list each time it checks (at start, after installs, on opening its plugin list)
            patch = afterPatch(loader, 'checkPluginUpdates', (_: any[], ret: any) => {
                if (unloaded || typeof ret?.then !== 'function') return ret
                return ret.then((updates: unknown) => {
                    if (updates instanceof Map && (found || updates.has(__PLUGIN_NAME__))) {
                        addToDeckyUpdates(loader, updates, found)
                        // Decky stored the list before this changed it, so its screens need telling again
                        try {
                            loader.deckyState?.setUpdates?.(updates)
                        } catch { }
                    }
                    return updates
                })
            })
        } catch (e) {
            warnN('Updates', "Couldn't add this plugin to Decky's update check", e)
        }
    }

    const showInDecky = () => {
        try {
            const state = loader?.deckyState
            const current = state?.publicState?.()?.updates
            const updates = current instanceof Map ? new Map(current) : new Map()
            addToDeckyUpdates(loader, updates, found)
            state?.setUpdates?.(updates)
        } catch (e) {
            warnN('Updates', "Couldn't show the update in Decky", e)
        }
    }

    const announce = async (update: Update) => {
        await settingsManager.settingsLoad
        // Once per version: after that, Decky's badge and its own update count keep reminding
        if (unloaded || settingsManager.settings.announcedUpdate === update.latest) return
        if (!toaster || !deckyAllowsNotifications(loader)) return
        settingsManager.setSetting('announcedUpdate', update.latest)
        toaster.toast({
            title: pluginName,
            body: `Version ${update.latest} is available. Select to update.`,
            logo: <PluginIcon size='1em' />,
            icon: <FaDownload />,
            onClick: () => installUpdate(update),
        })
    }

    ;(async () => {
        await sleep(FIRST_CHECK_DELAY_MS)
        while (!unloaded) {
            const update = await checkForUpdate()
            if (unloaded) break
            if (update?.latest !== found?.latest) {
                found = update
                showInDecky()
                if (update) announce(update)
            }
            await sleep(RECHECK_MS)
        }
    })()

    return () => {
        unloaded = true
        patch?.unpatch()
        if (found) {
            found = undefined
            showInDecky()
        }
    }
}
