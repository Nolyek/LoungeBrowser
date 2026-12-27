// The placement follows decky-pip by Ross Squires (https://github.com/rossimo/decky-pip), BSD-3-Clause: see
// LICENSES/decky-pip-BSD-3-Clause.txt. Copyright (c) 2024, Hypothetical Plugin Developer. Original Copyright (c)
// 2022-2024, Steam Deck Homebrew. Measuring the screen instead of assuming a Steam Deck, and the Quick Access width
// fallback, follow Fofer's decky-steam-pip fork (https://github.com/Fofer/decky-steam-pip).
import { getGamepadNavigationTrees } from "decky-frontend-lib"
import { VFC, useEffect, useLayoutEffect, useState } from "react"
import type BrowserTabHandler from "../classes/BrowserTabHandler"
import { PipPosition, pipManager, usePip } from "../classes/PipManager"
import { getSPWindow } from "../init"
import { UIComposition, useUIComposition } from "../lib/uiComposition"

interface Rect {
    x: number
    y: number
    width: number
    height: number
}

/** The Steam Deck's screen in Steam's units. The picture's sizes and margins were made for it, and scale from it. */
const DECK_WIDTH = 854
const DECK_HEIGHT = 534
const PICTURE_WIDTH = 0.4
const PICTURE_ASPECT = 16 / 9
const EXPANDED_MARGIN = 30
/** Steam's keyboard, as a share of the screen's height. It can't be measured. */
const KEYBOARD_HEIGHT = 0.45
/** On a Steam Machine, Quick Access reports the whole screen as its size, so use roughly what it covers */
const QAM_WIDTH = 0.25

/** Steam's main window, in the same units as SetBounds, which Steam's own browser container gives it */
const getScreen = () => {
    const window = getSPWindow()
    return {
        width: window?.innerWidth || window?.outerWidth || DECK_WIDTH,
        height: window?.innerHeight || window?.outerHeight || DECK_HEIGHT,
    }
}

/** The window of one of Steam's menus, if it's showing. The keyboard's is only there while it's up. */
const getVisibleWindow = (treeId: string, checkHidden = true): Window | null => {
    try {
        const tree: any = getGamepadNavigationTrees().find((tree: any) => tree?.id === treeId)
        const window = tree?.m_Root?.m_element?.ownerDocument?.defaultView
        return window && !(checkHidden && window.document.hidden) ? window : null
    } catch {
        return null
    }
}

/** How much of the left and right of the screen Steam's menu and Quick Access cover, and whether the keyboard is up */
const getCovered = (screenWidth: number) => {
    const menuWidth = getVisibleWindow('MainNavMenuContainer')?.outerWidth ?? 0
    const qam = getVisibleWindow('QuickAccess-NA')
    const qamWidth = !qam ? 0 : qam.outerWidth > 0 && qam.outerWidth < screenWidth * 0.6 ? qam.outerWidth : screenWidth * QAM_WIDTH
    return {
        // A menu that reports most of the screen is measuring its whole window, not what it shows
        left: menuWidth < screenWidth * 0.6 ? menuWidth : 0,
        right: qamWidth,
        keyboard: !!getVisibleWindow('virtual keyboard', false),
    }
}

const sameRect = (a: Rect, b: Rect) => a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height

export const getPictureBounds = (expanded: boolean, position: PipPosition, size: number, margin: number): Rect => {
    const screen = getScreen()
    const covered = getCovered(screen.width)
    const scale = screen.width / DECK_WIDTH
    const gap = (expanded ? EXPANDED_MARGIN : margin) * scale

    const area = {
        x: covered.left + gap,
        y: gap,
        width: screen.width - covered.left - covered.right - gap * 2,
        height: screen.height * (covered.keyboard ? 1 - KEYBOARD_HEIGHT : 1) - gap * 2,
    }
    if (expanded) return roundRect(area)

    let width = screen.width * PICTURE_WIDTH * size
    let height = width / PICTURE_ASPECT
    // Squeezed between the menus or above the keyboard, the picture shrinks rather than spill under them
    const fit = Math.min(1, area.width / width, area.height / height)
    width *= fit
    height *= fit

    const left = area.x
    const centerX = area.x + (area.width - width) / 2
    const right = area.x + area.width - width
    const top = area.y
    const centerY = area.y + (area.height - height) / 2
    const bottom = area.y + area.height - height
    const corners: Record<PipPosition, [number, number]> = {
        [PipPosition.TopLeft]: [left, top],
        [PipPosition.Top]: [centerX, top],
        [PipPosition.TopRight]: [right, top],
        [PipPosition.Right]: [right, centerY],
        [PipPosition.BottomRight]: [right, bottom],
        [PipPosition.Bottom]: [centerX, bottom],
        [PipPosition.BottomLeft]: [left, bottom],
        [PipPosition.Left]: [left, centerY],
    }
    const [x, y] = corners[position] ?? corners[PipPosition.TopRight]
    return roundRect({ x, y, width, height })
}

const roundRect = ({ x, y, width, height }: Rect): Rect => ({
    x: Math.round(x),
    y: Math.round(y),
    width: Math.max(1, Math.round(width)),
    height: Math.max(1, Math.round(height)),
})

/** Steam's menus open and close without telling plugins, so look four times a second, like decky-pip */
const usePictureBounds = (): Rect => {
    const read = () => getPictureBounds(pipManager.expanded, pipManager.position, pipManager.size, pipManager.margin)
    const [bounds, setBounds] = useState(read)
    useEffect(() => {
        const update = () => setBounds(current => {
            const next = read()
            return sameRect(current, next) ? current : next
        })
        update()
        const interval = setInterval(update, 250)
        const unsubscribe = pipManager.subscribe(update)
        return () => {
            clearInterval(interval)
            unsubscribe()
        }
    }, [])
    return bounds
}

const FloatingTab: VFC<{ handler: BrowserTabHandler }> = ({ handler }) => {
    useUIComposition(UIComposition.Notification)
    const { x, y, width, height } = usePictureBounds()
    const view = handler.browser.m_browserView

    useLayoutEffect(() => {
        try {
            view.SetBounds(x, y, width, height)
            view.SetVisible(true)
        } catch { }
    }, [x, y, width, height])

    useEffect(() => {
        // The browser's container for this tab hides it as it unmounts, which can land just after the picture first
        // shows, so show it again a moment later
        const timers = [100, 500].map(ms => setTimeout(() => {
            if (pipManager.handler !== handler) return
            try {
                view.SetVisible(true)
            } catch { }
        }, ms))
        return () => {
            timers.forEach(clearTimeout)
            // pipManager.stop() hides it already. Hide it here too when the plugin unloads with the picture up.
            if (pipManager.handler === handler) {
                try {
                    view.SetVisible(false)
                } catch { }
            }
        }
    }, [])

    return null
}

/** Mounted for the whole time the plugin runs, so the picture stays up wherever you go in Steam */
export const PictureInPicture: VFC = () => {
    const pip = usePip()
    return pip.handler ? <FloatingTab key={pip.handler.id} handler={pip.handler} /> : null
}
