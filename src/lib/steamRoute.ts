import { Router } from 'decky-frontend-lib'
import { routePath } from '../init'

/** Steam's page while a game is in front of its interface */
const GAME_IN_FRONT_PATH = '/apprunning'

/** The page Steam's main window is on, such as /webbrowser, without the /routes in front */
export const currentSteamPath = (): string => {
    let path: unknown
    try {
        path = (Router as any).WindowStore?.GamepadUIMainWindowInstance?.LocationPathName
    } catch { }
    if (typeof path !== 'string' || !path) path = window.location.pathname
    return (path as string).replace(/^\/routes(?=\/)/, '')
}

export const isOnBrowserRoute = () => currentSteamPath() === routePath

/**
 * The game is in front, and Steam's interface is hidden behind it. Steam's menus opened over the game keep this page.
 * Anywhere else Steam's interface covers the game.
 */
export const isGameInFront = () => currentSteamPath() === GAME_IN_FRONT_PATH
