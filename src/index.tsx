import { definePlugin, ServerAPI, sleep, staticClasses } from "decky-frontend-lib";
import { useEffect } from "react";
import { getSPWindow, pluginName, routePath } from "./init";
import { QAMContent } from "./components/QAMContent";
import { PluginIcon } from "./components/native-components/PluginIcon";
import { appendStyles } from "./components/styling";
import { TabbedBrowser } from "./components/TabbedBrowser";
import { tabManager } from "./classes/TabManager";
import { registerSteamMenu, steamMenuStatus } from "./steamMenu";
import { BrowserMenuIcon, BrowserMenuLabel } from "./components/BrowserMenuEntry";
import { settingsManager } from "./classes/SettingsManager";
import { favoritesManager } from "./classes/FavoritesManager";
import { patchSearchBar, searchBarState, unpatchSearchBar } from "./patches/searchBarPatch";
import { backendService } from "./classes/BackendService";
import { WSManager } from './classes/WSManager';
import { error } from './lib/log';
import { initApi, removeApi } from './classes/Api';
import { registerForOnResumeFromSuspend } from './lib/SleepManager';
import { PictureInPicture } from './components/PictureInPicture';
import { pipManager } from './classes/PipManager';
import { registerDeckyUpdates } from './lib/deckyUpdates';
import { restartAfterUpdate } from './lib/restartAfterUpdate';
import { returnFloatingTab, watchBrowserRoute } from './lib/utils';

// The address bar patch gives up if Steam's header can't be found while the plugin loads, as when Decky reloads plugins
// while its settings are open. Steam's header is there once the browser opens, so try again then.
// Opening the browser also brings a floating tab back into it right away (watchBrowserRoute does too, a moment later)
const BrowserRoute = () => {
    useEffect(() => {
        if (searchBarState.patchFailed) patchSearchBar()
        returnFloatingTab()
    }, [])
    return <TabbedBrowser tabManager={tabManager} />
}

const pipComponentName = 'WebBrowserPlusPictureInPicture'

export default definePlugin((serverApi: ServerAPI) => {
    backendService.init(serverApi)
    backendService.setMainTab()
        .then(({ id, key, port }) => tabManager.setWSManager(new WSManager(port, id, key)))
        .catch(e => error('Error setting main tab for establishing ws server', e))
    settingsManager.init()
    favoritesManager.init()
    initApi();

    serverApi.routerHook.addRoute(routePath, () => <BrowserRoute />)
    serverApi.routerHook.addGlobalComponent(pipComponentName, PictureInPicture)
    let unloaded = false
    ;(async () => {
        for (let t = 0; !unloaded && !getSPWindow() && t < 60000; t += 500) await sleep(500)
        if (!unloaded) appendStyles(getSPWindow())
    })()
    // Shared with Steamcord, which uses order 10, so Browser comes right after it
    const menuEntry = {
        id: 'webbrowser',
        route: routePath,
        // The menu renders any label; the shared module's type says string only because its other users pass one
        label: <BrowserMenuLabel label='Browser' /> as unknown as string,
        icon: <BrowserMenuIcon />,
        order: 20,
    }
    let unregisterMenu = registerSteamMenu(menuEntry)
    // The shared module stops looking for Steam's menu after 60 seconds, for example when Decky reloads every plugin
    // while its own settings are open, and then the Browser and Steamcord entries stay missing. Registering again
    // starts a new search, and does nothing while the module is working.
    const menuRetry = setInterval(() => {
        if (!unloaded && steamMenuStatus() === 'unavailable') unregisterMenu = registerSteamMenu(menuEntry)
    }, 30000)
    patchSearchBar()
    const unregisterDeckyUpdates = registerDeckyUpdates(serverApi.toaster)
    const cancelRestart = restartAfterUpdate(serverApi.toaster)
    const stopWatchingRoute = watchBrowserRoute()
    const unregisterOnResume = registerForOnResumeFromSuspend(patchSearchBar).unregister
    const unregisterForAppLifetime = SteamClient.GameSessions.RegisterForAppLifetimeNotifications(patchSearchBar).unregister
    const unregisterForAppOvelay = SteamClient.Overlay.RegisterForOverlayActivated(() => { if (searchBarState.useFallbackSearch) patchSearchBar() }).unregister;
    return {
        title: <div className={staticClasses.Title}>{pluginName}</div>,
        content: <QAMContent />,
        icon: <PluginIcon size='1em' />,
        onDismount() {
            serverApi.routerHook.removeRoute(routePath);
            pipManager.stop()
            serverApi.routerHook.removeGlobalComponent(pipComponentName)
            unloaded = true
            clearInterval(menuRetry)
            unregisterMenu()
            unpatchSearchBar()
            unregisterDeckyUpdates()
            cancelRestart()
            stopWatchingRoute()
            unregisterOnResume()
            unregisterForAppLifetime()
            unregisterForAppOvelay()
            removeApi();
        },
    };
});


