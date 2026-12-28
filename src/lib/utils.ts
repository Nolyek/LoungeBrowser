import { status } from '../pluginState';
import { Navigation, PatchOptions, replacePatch, Router, sleep } from 'decky-frontend-lib';
import { tabManager } from '../classes/TabManager';
import { routePath } from '../init';
import { GamepadUIAudio, SFXPath } from './GamepadUIAudio';
import { OnCancelType } from '../classes/BrowserTabHandler';
import { pipManager } from '../classes/PipManager';
import { showBrowserTab } from '../components/TabbedBrowser';
import { isOnBrowserRoute } from './steamRoute';


export const killBrowser = async (onClose?: () => void) => {
    if (window.location.pathname === '/routes' + routePath) {
        Navigation.NavigateBack()
    }
    while (window.location.pathname === '/routes' + routePath) {
        await sleep(100)
    }
    status.running = false
    tabManager.closeAllTabs()
    onClose?.()
}

export function playUISound(path: SFXPath) {
    if (settingsStore?.m_ClientSettings?.enable_ui_sounds) GamepadUIAudio?.AudioPlaybackManager.PlayAudioURL(path);
}

export function addClasses(...strings: any[]) {
    return strings.filter(string => string).join(' ');
}

/** Goes back to the open tabs, or starts the browser with the default ones. */
export const openBrowser = () => {
    Router.CloseSideMenus();
    if (window.location.pathname !== '/routes' + routePath) Router.Navigate(routePath);
};

/** When the browser opens, a floating tab goes back into it, so you land on its page */
export const returnFloatingTab = () => {
    const handler = pipManager.handler;
    if (!handler) return;
    pipManager.stop();
    if (tabManager.getTabIndexById(handler.id) < 0) return;
    tabManager.setActiveTabById(handler.id);
    showBrowserTab(handler.id);
};

/** How often the picture is checked against the switch and Steam's page */
const PICTURE_CHECK_MS = 200;
/** Kill Browser leaves the browser and stops it just after, so leaving only floats a tab once this has passed */
const LEAVE_SETTLE_MS = 300;

let offBrowserSince: number | undefined;

/**
 * Makes the picture match the Picture in Picture switch: on, the tab you were on floats whenever the browser isn't on
 * screen and goes back into its tab when it is; off, nothing floats. Returns a function that stops it.
 */
export const watchPicture = () => {
    const timer = setInterval(syncPicture, PICTURE_CHECK_MS);
    syncPicture();
    return () => {
        clearInterval(timer);
        offBrowserSince = undefined;
    };
};

export const syncPicture = () => {
    const onBrowser = isOnBrowserRoute();
    if (onBrowser) offBrowserSince = undefined;
    else offBrowserSince ??= Date.now();
    const away = !onBrowser && Date.now() - (offBrowserSince ?? Date.now()) >= LEAVE_SETTLE_MS;
    const float = pipManager.enabled && status.running && tabManager.tabHandlers.length > 0;
    if (!float || onBrowser) {
        returnFloatingTab();
        return;
    }
    if (away && !pipManager.handler) pipManager.start(tabManager.getActiveTabHandler());
};

/** Turns the Picture in Picture switch on or off, and floats or brings back the tab to match right away */
export const setPictureEnabled = (on: boolean) => {
    pipManager.setEnabled(on);
    syncPicture();
};

export const openUrl = (url: string, inNewtab?: boolean, autoKill = false) => {
    if (!status.running) {
        status.running = true;
        tabManager.createTab(url, autoKill ? OnCancelType.KILL_BROWSER : OnCancelType.NONE);
        Router.CloseSideMenus();
        Router.Navigate(routePath);
    } else {
        if (inNewtab) {
            tabManager.createTab(url, autoKill ? OnCancelType.CLOSE_TAB : OnCancelType.NONE);
        } else {
            tabManager.activeTabLoad(url);
        }
        Router.CloseSideMenus();
        if (window.location.pathname !== '/routes' + routePath) {
            Router.Navigate(routePath);
        }
    }
};

export function maxLifetimeReplacePatch(object: any, property: string, handler: (args: any[]) => any, lifetimeMs: number, options?: PatchOptions) {
    const patch = replacePatch(object, property, handler, options);

    (async () => {
        await sleep(lifetimeMs);
        if (!patch.hasUnpatched) {
            patch.unpatch();
        }
    })();
}