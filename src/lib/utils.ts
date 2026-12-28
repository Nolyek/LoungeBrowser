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

/** Floats the browser's current tab over the rest of Steam. From the browser, also goes back to wherever you were before it. */
export const startPip = (leaveBrowser = true) => {
    if (!status.running) return;
    pipManager.start(tabManager.getActiveTabHandler());
    if (leaveBrowser && window.location.pathname === '/routes' + routePath) Navigation.NavigateBack();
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

/** With Float When Leaving Browser on, leaving the browser floats the tab you were on */
export const floatOnLeave = async () => {
    if (!pipManager.floatOnLeave || !status.running) return;
    // Kill Browser leaves the browser too, and stops it just after
    await sleep(300);
    if (!status.running || isOnBrowserRoute()) return;
    pipManager.start(tabManager.getActiveTabHandler());
};

/** How often Steam's page is checked for coming to or leaving the browser */
const ROUTE_CHECK_MS = 200;

/**
 * Brings a floating tab back whenever the browser comes on screen, and floats the current tab when it goes (with Float
 * When Leaving Browser on). This follows Steam's page rather than the browser's page mounting, which doesn't happen
 * every way back to the browser. Returns a function that stops it.
 */
export const watchBrowserRoute = () => {
    let wasOnBrowser = isOnBrowserRoute();
    const timer = setInterval(() => {
        const onBrowser = isOnBrowserRoute();
        if (onBrowser === wasOnBrowser) return;
        wasOnBrowser = onBrowser;
        if (onBrowser) returnFloatingTab();
        else floatOnLeave();
    }, ROUTE_CHECK_MS);
    return () => clearInterval(timer);
};

/** Puts the floating tab back in the browser, and opens the browser on it unless stayHere is set. */
export const endPip = (stayHere = false) => {
    const handler = pipManager.handler;
    if (!handler) return;
    pipManager.stop();
    if (stayHere || tabManager.getTabIndexById(handler.id) < 0) return;
    tabManager.setActiveTabById(handler.id);
    showBrowserTab(handler.id);
    openBrowser();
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