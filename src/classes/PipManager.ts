import { useEffect, useState } from "react"
import type BrowserTabHandler from "./BrowserTabHandler"
import { settingsManager } from "./SettingsManager"

/** Where the picture sits, clockwise from the top left corner */
export enum PipPosition {
    TopLeft,
    Top,
    TopRight,
    Right,
    BottomRight,
    Bottom,
    BottomLeft,
    Left
}

export const pipPositionNames = ['Top Left', 'Top', 'Top Right', 'Right', 'Bottom Right', 'Bottom', 'Bottom Left', 'Left']

export const PIP_SIZES = [0.7, 1, 1.3]
/** In the Steam Deck's 854 pixel wide units, scaled to the screen */
export const PIP_MARGINS = [0, 30, 60]

/**
 * One tab at a time can float over the rest of Steam: with the switch on, the tab you were on, while the browser isn't
 * on screen (see watchPicture). The tab's own browser view moves into the picture, so a video
 * keeps playing without reloading.
 */
class PipManager {
    handler?: BrowserTabHandler
    expanded = false
    private listeners = new Set<() => void>()

    get position(): PipPosition {
        return settingsManager.settings.pipPosition ?? PipPosition.TopRight
    }
    get size(): number {
        return settingsManager.settings.pipSize ?? 1
    }
    get margin(): number {
        return settingsManager.settings.pipMargin ?? PIP_MARGINS[1]
    }

    /** The Picture in Picture switch. Kept under its first name, from when it only floated a tab on leaving the browser. */
    get enabled(): boolean {
        return !!settingsManager.settings.pipOnLeave
    }

    setEnabled(on: boolean) {
        settingsManager.setSetting('pipOnLeave', on)
        this.notify()
    }

    get fillVideo(): boolean {
        return !!settingsManager.settings.pipFillVideo
    }
    get muteFloating(): boolean {
        return !!settingsManager.settings.pipMuted
    }
    /** As a percentage of the page's own volume */
    get volume(): number {
        return settingsManager.settings.pipVolume ?? 100
    }

    setFillVideo(on: boolean) {
        settingsManager.setSetting('pipFillVideo', on)
        this.notify()
    }
    setMuteFloating(on: boolean) {
        settingsManager.setSetting('pipMuted', on)
        this.notify()
    }
    setVolume(volume: number) {
        settingsManager.setSetting('pipVolume', volume)
        this.notify()
    }

    isFloating(tabId: string) {
        return !!this.handler && this.handler.id === tabId
    }

    start(handler: BrowserTabHandler | undefined) {
        if (!handler || handler === this.handler) return
        this.stop()
        // Keys and the controller stay with Steam instead of going to a page you can't see to use
        handler.browser.m_browserView.SetFocus(false)
        this.handler = handler
        this.expanded = false
        this.notify()
    }

    /** Takes the tab out of the picture. It shows again in the browser, the next time its tab is on screen. */
    stop() {
        const handler = this.handler
        if (!handler) return
        this.handler = undefined
        this.expanded = false
        // Before anything re-renders, so the browser's own container can show the tab again right after
        try {
            handler.browser.m_browserView.SetVisible(false)
        } catch { }
        this.notify()
    }

    setExpanded(expanded: boolean) {
        this.expanded = expanded
        this.notify()
    }

    setPosition(position: PipPosition) {
        settingsManager.setSetting('pipPosition', position)
        this.notify()
    }

    setSize(size: number) {
        settingsManager.setSetting('pipSize', size)
        this.notify()
    }

    setMargin(margin: number) {
        settingsManager.setSetting('pipMargin', margin)
        this.notify()
    }

    subscribe(listener: () => void) {
        this.listeners.add(listener)
        return () => { this.listeners.delete(listener) }
    }

    private notify() {
        this.listeners.forEach(listener => listener())
    }
}

export const pipManager = new PipManager()

/** Re-renders the calling component whenever the picture changes */
export const usePip = () => {
    const [, setRevision] = useState(0)
    useEffect(() => pipManager.subscribe(() => setRevision(revision => revision + 1)), [])
    return pipManager
}
