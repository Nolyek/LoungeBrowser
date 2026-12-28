// The placement follows decky-pip by Ross Squires (https://github.com/rossimo/decky-pip), BSD-3-Clause: see
// LICENSES/decky-pip-BSD-3-Clause.txt. Copyright (c) 2024, Hypothetical Plugin Developer. Original Copyright (c)
// 2022-2024, Steam Deck Homebrew. Measuring the screen instead of assuming a Steam Deck, and the Quick Access width
// fallback, follow Fofer's decky-steam-pip fork (https://github.com/Fofer/decky-steam-pip).
import { Router, getGamepadNavigationTrees } from "decky-frontend-lib"
import { VFC, useEffect, useLayoutEffect, useRef, useState } from "react"
import type BrowserTabHandler from "../classes/BrowserTabHandler"
import { PipPosition, pipManager, usePip } from "../classes/PipManager"
import { getSPWindow } from "../init"
import { backendService } from "../classes/BackendService"
import { UIComposition, useUIComposition } from "../lib/uiComposition"
import { isGameInFront } from "../lib/steamRoute"
import { applyFloatingMedia, enterFullscreen, restoreFloatingMedia, unfillPicture } from "../lib/media"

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
/** What Quick Access covers when its panel can't be measured */
const QAM_WIDTH = 0.25
/** A menu reaching further in than this is a misreading */
const MAX_MENU_WIDTH = 0.5
/** The frame's corner radius, in the Steam Deck's units */
const FRAME_RADIUS = 4.5
/**
 * How far in from the frame the tab sits, as a share of the radius. Steam's browser views can't have round corners or
 * show through, so the page's own corners get painted in the frame's colour (see roundPageCorners), and the tab's square
 * corners have to stay inside the frame's curve, which needs about 0.3 of the radius.
 */
const FRAME_INSET_SHARE = 0.3
const FRAME_COLOR = '#0e141b'
/** Pages reload and navigate, losing the corners, so they're put back this often */
const CORNERS_REFRESH_MS = 2000

/** Steam's main window, in the same units as SetBounds, which Steam's own browser container gives it */
const getScreen = () => {
    const window = getSPWindow()
    return {
        width: window?.innerWidth || window?.outerWidth || DECK_WIDTH,
        height: window?.innerHeight || window?.outerHeight || DECK_HEIGHT,
    }
}

/** One of Steam's menus, if it's showing: its window, and its panel's place in that window */
const getMenu = (treeId: string) => {
    try {
        const tree: any = getGamepadNavigationTrees().find((tree: any) => tree?.id === treeId)
        const element = tree?.m_Root?.m_element
        const window: Window | undefined = element?.ownerDocument?.defaultView
        if (!window || window.document.hidden) return null
        return { window, rect: element.getBoundingClientRect?.() as DOMRect | undefined }
    } catch {
        return null
    }
}

/**
 * How far in from its edge of the screen a menu reaches, or undefined if that can't be told. On the Steam Deck each
 * menu has a window about its own size. On a Steam Machine the window spans the screen and the panel sits inside it,
 * so its own size says nothing, and the panel's place in it is measured instead.
 */
const menuReach = (menu: ReturnType<typeof getMenu>, edge: 'left' | 'right', screenWidth: number): number | undefined => {
    if (!menu) return 0
    const windowWidth = menu.window.innerWidth || menu.window.outerWidth
    if (!windowWidth) return undefined
    let reach: number | undefined
    if (windowWidth < screenWidth * 0.6) reach = windowWidth
    else if (menu.rect && menu.rect.width > 0) {
        const scale = screenWidth / windowWidth
        reach = (edge === 'right' ? windowWidth - menu.rect.left : menu.rect.right) * scale
    }
    return reach !== undefined && reach > 0 && reach <= screenWidth * MAX_MENU_WIDTH ? reach : undefined
}

/** Steam's own answer: the keyboard's navigation tree stays registered after it closes, so that can't tell */
const isKeyboardShowing = () => {
    try {
        const store: any = Router.WindowStore
        const windows: any[] = [store?.GamepadUIMainWindowInstance, ...(Array.isArray(store?.SteamUIWindows) ? store.SteamUIWindows : [])]
        return windows.some(instance => {
            const manager = instance?.VirtualKeyboardManager ?? instance?.m_VirtualKeyboardManager
            const showing = manager?.IsShowingVirtualKeyboard
            return !!(typeof showing === 'function' ? showing.call(manager) : showing?.Value)
        })
    } catch {
        return false
    }
}

/** How much of the left and right of the screen Steam's menu and Quick Access cover, and whether the keyboard is up */
const getCovered = (screenWidth: number) => {
    const qam = getMenu('QuickAccess-NA')
    return {
        left: menuReach(getMenu('MainNavMenuContainer'), 'left', screenWidth) ?? 0,
        right: menuReach(qam, 'right', screenWidth) ?? (qam ? screenWidth * QAM_WIDTH : 0),
        keyboard: isKeyboardShowing(),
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

/** The rounded frame drawn behind the tab, and where the tab sits in it. Both in the same units as SetBounds. */
export const getFrame = (bounds: Rect) => {
    const scale = getScreen().width / DECK_WIDTH
    const radius = Math.max(4, Math.round(FRAME_RADIUS * scale))
    const inset = Math.ceil(radius * FRAME_INSET_SHARE)
    return {
        radius,
        /** The page's corners, inside the frame's */
        innerRadius: radius - inset,
        shadow: Math.round(4 * scale),
        view: roundRect({ x: bounds.x + inset, y: bounds.y + inset, width: bounds.width - inset * 2, height: bounds.height - inset * 2 }),
    }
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

/** Keeps Steam's interface drawn over the game, where the picture is, while mounted */
const KeepOverGame: VFC = () => {
    useUIComposition(UIComposition.Notification)
    return null
}

const GAME_CHECK_MS = 200

/**
 * Only while the game is in front. Elsewhere Steam's interface covers the game already, and on a page Steam doesn't
 * know, such as the browser's, the request would hold it at the level that leaves the controls with the game.
 */
const useGameInFront = () => {
    const [inFront, setInFront] = useState(isGameInFront)
    useEffect(() => {
        const timer = setInterval(() => setInFront(isGameInFront()), GAME_CHECK_MS)
        return () => clearInterval(timer)
    }, [])
    return inFront
}

/**
 * Drawn in Steam's interface just behind the tab, so the picture has round corners and a shadow and looks like it floats
 * over the game or Steam. It can't catch clicks, and goes straight into Steam's main window, so nothing around it in
 * Steam's page can move it.
 */
const Frame: VFC<{ bounds: Rect, radius: number, shadow: number }> = ({ bounds, radius, shadow }) => {
    const frame = (
        <div
            style={{
                position: 'fixed',
                left: bounds.x,
                top: bounds.y,
                width: bounds.width,
                height: bounds.height,
                borderRadius: radius,
                background: FRAME_COLOR,
                boxShadow: `0 ${shadow}px ${shadow * 5}px rgba(0, 0, 0, 0.6), 0 0 ${shadow * 2}px rgba(0, 0, 0, 0.4)`,
                pointerEvents: 'none',
                zIndex: 10000,
            }}
        />
    )
    const body = getSPWindow()?.document?.body
    const createPortal = (window as any).SP_REACTDOM?.createPortal
    return body && createPortal ? createPortal(frame, body) : frame
}

// Runs inside the page, so it can't use anything from outside its own body. A radius of 0 takes the corners away.
const roundPageCorners = (radius: number, viewWidth: number, color: string) => {
    const id = 'lounge-browser-picture-corners'
    let host = document.getElementById(id)
    if (radius <= 0 || !viewWidth) {
        host?.remove()
        return
    }
    // The page's pixels needn't be Steam's
    const r = radius * (window.innerWidth / viewWidth)
    if (!host) {
        host = document.createElement('div')
        host.id = id
        for (let i = 0; i < 4; i++) host.appendChild(document.createElement('div'))
        document.documentElement.appendChild(host)
    }
    host.style.cssText = 'all: initial; position: fixed; inset: 0; pointer-events: none; z-index: 2147483647;'
    const corners = [['top', 'left', '100% 100%'], ['top', 'right', '0% 100%'], ['bottom', 'left', '100% 0%'], ['bottom', 'right', '0% 0%']]
    corners.forEach(([v, h, center], i) => {
        const corner = host!.children[i] as HTMLElement
        corner.style.cssText = `all: initial; position: fixed; ${v}: 0; ${h}: 0; width: ${r}px; height: ${r}px; pointer-events: none; ` +
            `background: radial-gradient(circle at ${center}, transparent ${Math.max(0, r - 0.75)}px, ${color} ${r}px);`
    })
}

/** Rounds the floating page's own corners to match the frame, while mounted */
const usePageCorners = (handler: BrowserTabHandler, radius: number, viewWidth: number) => {
    useEffect(() => {
        const apply = () => {
            if (!handler.hasTarget) return
            backendService.runInTarget(handler.id, roundPageCorners, false, radius, viewWidth, FRAME_COLOR).catch(() => { })
        }
        apply()
        const timer = setInterval(apply, CORNERS_REFRESH_MS)
        return () => clearInterval(timer)
    }, [radius, viewWidth])
    // Back in the browser, the page shows square again
    useEffect(() => () => {
        backendService.runInTarget(handler.id, roundPageCorners, false, 0, 0, FRAME_COLOR).catch(() => { })
    }, [])
}

/**
 * Mutes the floating page and sets its volume as the picture's settings ask, while mounted, and puts the page back as
 * it was after. Checked as often as the corners, since pages navigate and load new videos.
 */
const useFloatingMedia = (handler: BrowserTabHandler) => {
    useEffect(() => {
        const apply = () => {
            if (!handler.hasTarget) return
            applyFloatingMedia(handler.id, { mute: pipManager.muteFloating, volume: pipManager.volume / 100 })
        }
        apply()
        const timer = setInterval(apply, CORNERS_REFRESH_MS)
        // Settings changed in Quick Access take effect right away
        const unsubscribe = pipManager.subscribe(apply)
        return () => {
            clearInterval(timer)
            unsubscribe()
            restoreFloatingMedia(handler.id)
        }
    }, [])
}

/** Expanding the picture makes its video fullscreen, and shrinking it puts the page back */
const EXPAND_SETTLE_MS = 400

const useFullscreenWhenExpanded = (handler: BrowserTabHandler, expanded: boolean) => {
    const first = useRef(true)
    useEffect(() => {
        // Floating starts small, and a tab that floats already fullscreen stays as it is
        if (first.current) {
            first.current = false
            if (!expanded) return
        }
        if (!handler.hasTarget) return
        if (!expanded) {
            unfillPicture(handler.id)
            return
        }
        // After the picture has grown, so the site lays its player out for the new size
        const timer = setTimeout(() => {
            if (pipManager.handler === handler && pipManager.expanded) enterFullscreen(handler.id, true)
        }, EXPAND_SETTLE_MS)
        return () => clearTimeout(timer)
    }, [expanded])
}

const FloatingTab: VFC<{ handler: BrowserTabHandler }> = ({ handler }) => {
    const gameInFront = useGameInFront()
    const bounds = usePictureBounds()
    const { radius, innerRadius, shadow, view: { x, y, width, height } } = getFrame(bounds)
    const view = handler.browser.m_browserView
    usePageCorners(handler, innerRadius, width)
    useFloatingMedia(handler)
    useFullscreenWhenExpanded(handler, usePip().expanded)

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

    return <>
        <Frame bounds={bounds} radius={radius} shadow={shadow} />
        {gameInFront && <KeepOverGame />}
    </>
}

/** Mounted for the whole time the plugin runs, so the picture stays up wherever you go in Steam */
export const PictureInPicture: VFC = () => {
    const pip = usePip()
    return pip.handler ? <FloatingTab key={pip.handler.id} handler={pip.handler} /> : null
}
