// The hook lookup is from decky-pip by Ross Squires (https://github.com/rossimo/decky-pip), BSD-3-Clause: see
// LICENSES/decky-pip-BSD-3-Clause.txt. Copyright (c) 2024, Hypothetical Plugin Developer. Original Copyright (c)
// 2022-2024, Steam Deck Homebrew.
// Changed here: the new Steam client doesn't export the hook, so it's also looked for among unexported variables, and
// rebuilt from Steam's composition manager as a last resort (as JDLKMR's fork of decky-pip does). It's looked up
// once, the first time it's needed, and a lookup that finds nothing gives a hook that does nothing.
import { findModuleChild } from "decky-frontend-lib";
import { findSteamVar, sourceOf } from "./steamScope";
import { logN, warnN } from "./log";

/** How much of Steam's interface gamescope draws over a running game */
export enum UIComposition {
    Hidden = 0,
    Notification = 1,
    Overlay = 2,
    Opaque = 3,
    OverlayKeyboard = 4,
}

type UseUIComposition = (composition: UIComposition) => unknown

const DEBUG_NAME = 'LoungeBrowserPictureInPicture'

const callsRequests = (source: string) =>
    source.includes("AddMinimumCompositionStateRequest") &&
    source.includes("ChangeMinimumCompositionStateRequest") &&
    source.includes("RemoveMinimumCompositionStateRequest")

/** Steam's hook, not the manager class that keeps the requests */
const isHook = (value: any) => {
    if (typeof value !== 'function') return false
    const source = sourceOf(value)
    return callsRequests(source) && !source.includes("m_mapCompositionStateRequests") && !/^class[\s{]/.test(source)
}

const isManager = (value: any) =>
    !!value && typeof value === 'object' &&
    typeof value.AddMinimumCompositionStateRequest === 'function' &&
    typeof value.RemoveMinimumCompositionStateRequest === 'function'

/**
 * Steam's hook asks its window's manager for the level while mounted. This does the same with a manager found on its
 * own. Steam's Add and Remove both take the level (and a name for its debug list), and Remove takes one request for
 * that level away.
 */
const hookFromManager = (manager: any): UseUIComposition => (composition) => {
    const React = (window as any).SP_REACT
    React.useEffect(() => {
        try {
            manager.AddMinimumCompositionStateRequest(composition, DEBUG_NAME)
        } catch (e) {
            warnN('Picture in Picture', "Steam's composition manager refused the request", e)
            return
        }
        return () => {
            try {
                manager.RemoveMinimumCompositionStateRequest(composition, DEBUG_NAME)
            } catch { }
        }
    }, [composition])
    return undefined
}

const lookUp = (): UseUIComposition | undefined => {
    const attempts: [string, () => any][] = [
        // Older clients export it
        ['exported hook', () => findModuleChild((m) => {
            if (typeof m !== "object") return undefined
            for (let prop in m) {
                if (isHook(m[prop])) return m[prop]
            }
        })],
        // The new client keeps it as a variable inside its module
        ['hook in Steam\'s code', () => findSteamVar(isHook)],
        ['composition manager', () => {
            const manager = findSteamVar(isManager)
            return manager ? hookFromManager(manager) : undefined
        }],
    ]
    for (const [how, attempt] of attempts) {
        try {
            const found = attempt()
            if (typeof found === 'function') {
                logN('Picture in Picture', `Using Steam's composition through the ${how}`)
                return found
            }
        } catch { }
    }
    return undefined
}

let resolved: UseUIComposition | undefined

/**
 * Keeps Steam's interface drawn over a running game while the calling component is mounted. Found the first time
 * it's called and kept after that, because changing it between renders would change the component's hooks.
 */
export const useUIComposition: UseUIComposition = (composition) => {
    if (!resolved) {
        const found = lookUp()
        if (!found) warnN('Picture in Picture', "Steam's composition wasn't found, so the picture only shows while Steam's interface is on screen")
        resolved = found ?? (() => undefined)
    }
    return resolved(composition)
}
