import { errorN } from "../lib/log";
import { ServerResponse } from "decky-frontend-lib";
import { Favorites } from "./FavoritesManager";
import { backendService } from "./BackendService";
import { status } from '../pluginState';


// Position 1 puts Browser first in the Steam menu, LAST_MENU_POSITION after the last entry
export const LAST_MENU_POSITION = 99

export enum SearchEngine {
    GOOGLE,
    BING,
    YAHOO,
    CUSTOM
}

interface Settings {
    homeUrl?: string
    defaultTabs: string[]
    searchEngine?: SearchEngine
    seenWarning?: boolean
    menuPosition: number
    customSearchUrl?: string
    noTabBar?: boolean
    pipPosition?: number
    pipSize?: number
    pipMargin?: number
    /** Float the current tab when leaving the browser */
    pipOnLeave?: boolean
    /** Floating tabs fill the picture with their video */
    pipFillVideo?: boolean
    /** Floating tabs are muted */
    pipMuted?: boolean
    /** A floating tab's volume, as a percentage of its own */
    pipVolume?: number
    /** The newest version a toast has announced, so each is announced once */
    announcedUpdate?: string
    /** The version that last loaded, to notice an update */
    lastVersion?: string
}

interface History {
    [key: string]: string
}

interface BackendLoadArgs {
    manager: SaveDataSetType
}

interface BackendSaveSettingArgs {
    key: keyof Settings
    value: Settings[BackendSaveSettingArgs['key']]
}

type SaveDataSetType = 'settings' | 'favorites' | 'history'

interface BackendSaveDataArgs {
    manager: SaveDataSetType
    data: Settings | Favorites | History
}

export class SettingsManager {
    settings: Settings
    favorites: Favorites
    history: History
    settingsLoaded: boolean
    /** Whether settings were already saved before this load, as opposed to a fresh install */
    hadSettings = false
    favoritesLoaded: boolean
    historyLoaded: boolean
    settingsLoad: Promise<ServerResponse<Settings>> | undefined
    historyLoad: Promise<ServerResponse<History>> | undefined
    favoritesLoad: Promise<ServerResponse<Favorites>> | undefined

    constructor() {
        this.settingsLoaded = false
        this.favoritesLoaded = false
        this.historyLoaded = false
        this.settings = { defaultTabs: ['home'], menuPosition: 3 }
        this.favorites = {}
        this.history = {}
    }

    init() {
        this.load()
    }

    load() {
        if (!backendService.serverApi) throw new Error('The Server API has not been initialized')
        this.settingsLoad = backendService.serverApi.callPluginMethod<BackendLoadArgs, Settings>('load', { manager: 'settings' })
        this.favoritesLoad = backendService.serverApi.callPluginMethod<BackendLoadArgs, Favorites>('load', { manager: 'favorites' })
        this.historyLoad = backendService.serverApi.callPluginMethod<BackendLoadArgs, History>('load', { manager: 'history' })
        this.settingsLoad.then(({ success, result }) => {
            if (success) {
                if (Object.keys(result).length === 0) {
                    this.saveDataSet('settings')
                } else {
                    this.hadSettings = true
                    this.settings = result
                    if (!result.menuPosition) {
                        this.settings.menuPosition = 3
                        this.saveDataSet('settings')
                    } else if (result.menuPosition === 9) {
                        // 9 used to mean last, but with other plugins' entries in the menu it can be a real spot now
                        this.settings.menuPosition = LAST_MENU_POSITION
                        this.saveDataSet('settings')
                    }
                    status.noTabBar = !!this.settings.noTabBar
                }
                this.settingsLoaded = true
            }
            else errorN('Settings Manager', 'Failed to load settings')
        })
        this.favoritesLoad.then(({ success, result }) => {
            if (success) {
                this.favorites = result
                this.favoritesLoaded = true
            }
            else errorN('Settings Manager', 'Failed to load favorites')
        })
        this.historyLoad.then(({ success, result }) => {
            if (success) {
                this.history = result
                this.historyLoaded = true
            }
            else errorN('Settings Manager', 'Failed to load history')
        })
    }

    saveSetting(settingName: keyof Settings) {
        return backendService.serverApi!.callPluginMethod<BackendSaveSettingArgs>('save_setting', { key: settingName, value: this.settings[settingName] })
    }

    /** Resolves to the backend's answer, for the few callers that need to know it was saved */
    setSetting<Setting extends keyof Settings>(settingName: Setting, value: Settings[Setting]) {
        this.settings[settingName] = value
        return this.saveSetting(settingName)
    }

    saveDataSet(dataSet: SaveDataSetType) {
        backendService.serverApi!.callPluginMethod<BackendSaveDataArgs>('save_data', { manager: dataSet, data: this[dataSet] })
    }
}

export const settingsManager = new SettingsManager()