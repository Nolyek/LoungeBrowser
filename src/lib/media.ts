import { useEffect, useState } from 'react'
import { sleep } from 'decky-frontend-lib'
import { backendService } from '../classes/BackendService'

// These run inside the page, so each can't use anything from outside its own body.

/** Pauses whatever is playing, or plays the largest video */
const pageTogglePlayback = () => {
    const videos = Array.from(document.querySelectorAll('video'))
    if (videos.some(video => !video.paused)) {
        videos.forEach(video => video.pause())
        return 'paused'
    }
    const largest = videos.sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0]
    if (!largest) return 'none'
    largest.play()
    return 'playing'
}

/**
 * For sites that don't take the F key: makes the page's main video fill the tab, the playing one first, then the
 * largest. The video's player goes fullscreen rather than the bare video when it's about the same size, so the site's
 * controls and subtitles come along. A page with no video of its own uses its largest embedded frame, such as a
 * YouTube embed.
 */
const pageForceFullscreen = () => {
    if (document.fullscreenElement) return 'entered'
    const area = (el: Element) => {
        const r = el.getBoundingClientRect()
        return r.width > 0 && r.height > 0 ? r.width * r.height : 0
    }
    const videos = Array.from(document.querySelectorAll('video'))
        .map(video => ({ video, area: area(video) }))
        .filter(v => v.area > 0)
        .sort((a, b) => Number(!b.video.paused) - Number(!a.video.paused) || b.area - a.area)
    let target: Element | undefined
    if (videos.length) {
        const video = videos[0].video
        const own = video.getBoundingClientRect()
        target = video
        // Wrappers with no size of their own (the video is often positioned out of them) are passed over
        const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(6, b * 0.03)
        for (let el = video.parentElement; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
            const r = el.getBoundingClientRect()
            if (r.width > own.width && !near(r.width, own.width) || r.height > own.height && !near(r.height, own.height)) break
            if (near(r.width, own.width) && near(r.height, own.height)) target = el
        }
    } else {
        target = Array.from(document.querySelectorAll('iframe'))
            .map(frame => ({ frame, area: area(frame) }))
            .filter(f => f.area > 0)
            .sort((a, b) => b.area - a.area)[0]?.frame
    }
    if (!target?.requestFullscreen) return 'none'
    target.requestFullscreen().catch(() => { })
    return 'entered'
}

/** Mutes every video and sound on the page (and in frames from the same site), or unmutes them if all are muted */
const pageToggleMute = () => {
    const media: HTMLMediaElement[] = Array.from(document.querySelectorAll('video, audio'))
    document.querySelectorAll('iframe').forEach(frame => {
        try {
            media.push(...Array.from(frame.contentDocument?.querySelectorAll<HTMLMediaElement>('video, audio') ?? []))
        } catch { }
    })
    if (!media.length) return 'none'
    const mute = media.some(m => !m.muted)
    media.forEach(m => { m.muted = mute })
    return mute ? 'muted' : 'unmuted'
}

/** How far the D-pad and Quick Access skip through a video */
export const SEEK_SECONDS = 10

/** Moves the main video (the playing one first, then the largest) by this many seconds */
const pageSeek = (seconds: number) => {
    const videos = Array.from(document.querySelectorAll('video'))
        .filter(video => video.clientWidth * video.clientHeight > 0)
        .sort((a, b) => Number(!b.paused) - Number(!a.paused) || b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)
    const video = videos[0]
    if (!video) return 'none'
    const end = Number.isFinite(video.duration) ? video.duration : Infinity
    video.currentTime = Math.max(0, Math.min(end, video.currentTime + seconds))
    return 'moved'
}

const pageIsFullscreen = () => document.fullscreenElement ? 'yes' : 'no'

const pageExitFullscreen = () => {
    if (!document.fullscreenElement) return 'no'
    document.exitFullscreen().catch(() => { })
    return 'exited'
}

interface FloatingMedia {
    /** Keep it muted */
    mute: boolean
    /** Its volume, as a share of what the page had */
    volume: number
}

/**
 * Keeps a floating page as the picture's settings ask, and undoes only what it did itself: called with nothing set,
 * as when the tab goes back to the browser, it puts the page back as it was. Muting is done once per page, so a new
 * page gets it, and unmuting by hand in the picture sticks.
 */
const pageFloatingMedia = ({ mute, volume }: FloatingMedia) => {
    const w = window as any
    const media: HTMLMediaElement[] = Array.from(document.querySelectorAll('video, audio'))
    document.querySelectorAll('iframe').forEach(frame => {
        try {
            media.push(...Array.from(frame.contentDocument?.querySelectorAll<HTMLMediaElement>('video, audio') ?? []))
        } catch { }
    })

    // Volume: a share of each element's own, so the page's volume comes back exactly
    const original: WeakMap<HTMLMediaElement, number> = w.__loungeBrowserVolume ??= new WeakMap()
    media.forEach(m => {
        if (!original.has(m)) {
            if (volume === 1) return
            original.set(m, m.volume)
        }
        const target = Math.max(0, Math.min(1, original.get(m)! * volume))
        if (Math.abs(m.volume - target) > 0.001) m.volume = target
        if (volume === 1) original.delete(m)
    })

    if (mute && !w.__loungeBrowserMuted && media.length) {
        media.forEach(m => { m.muted = true })
        w.__loungeBrowserMuted = true
    } else if (!mute && w.__loungeBrowserMuted) {
        media.forEach(m => { m.muted = false })
        delete w.__loungeBrowserMuted
    }
    return 'ok'
}

/** Whether F can go to the page: 'fullscreen' already, 'video' to fill, or 'none' with nothing to fill */
const pageFullscreenState = () => {
    if (document.fullscreenElement) return 'fullscreen'
    const shown = (el: Element) => el.getBoundingClientRect().width * el.getBoundingClientRect().height > 0
    return Array.from(document.querySelectorAll('video, iframe')).some(shown) ? 'video' : 'none'
}

/** Notes that the picture made the video fullscreen, so it's undone when the picture shrinks or goes back */
const pageMarkFilled = () => {
    (window as any).__loungeBrowserFilled = true
    return 'ok'
}

/** Leaves fullscreen only if the picture made it so */
const pageUnfill = () => {
    const w = window as any
    if (!w.__loungeBrowserFilled) return 'no'
    delete w.__loungeBrowserFilled
    if (document.fullscreenElement) document.exitFullscreen().catch(() => { })
    return 'exited'
}

/** For the remote's buttons: whether something plays, whether it's all muted, whether it's fullscreen */
const pageMediaState = () => {
    const media: HTMLMediaElement[] = Array.from(document.querySelectorAll('video, audio'))
    return JSON.stringify({
        playing: media.some(m => !m.paused),
        muted: media.length > 0 && media.every(m => m.muted),
        fullscreen: !!document.fullscreenElement,
        hasMedia: media.length > 0,
    })
}

const run = async (tabId: string, fn: (...args: any[]) => string, ...args: any[]): Promise<string | undefined> => {
    try {
        const res: any = await backendService.runInTarget(tabId, fn, false, ...args)
        return res?.success ? res.result?.result?.result?.value : undefined
    } catch {
        return undefined
    }
}

/** Which tabs' pages have a video fullscreen, as far as the plugin last saw. B and the D-pad act differently there. */
const fullscreenTabs = new Set<string>()
const fullscreenListeners = new Set<() => void>()

const setFullscreen = (tabId: string, on: boolean) => {
    if (fullscreenTabs.has(tabId) === on) return
    if (on) fullscreenTabs.add(tabId)
    else fullscreenTabs.delete(tabId)
    fullscreenListeners.forEach(listener => listener())
}

export const isFullscreen = (tabId: string) => fullscreenTabs.has(tabId)

/** Re-renders the caller when a tab's page goes in or out of fullscreen */
export const useFullscreen = (tabId: string) => {
    const [, setRevision] = useState(0)
    useEffect(() => {
        const listener = () => setRevision(revision => revision + 1)
        fullscreenListeners.add(listener)
        return () => { fullscreenListeners.delete(listener) }
    }, [])
    return fullscreenTabs.has(tabId)
}

/** Sites leave fullscreen by themselves too, so the tab on screen checks now and then */
export const checkFullscreen = async (tabId: string) => {
    const state = await run(tabId, pageIsFullscreen)
    if (state) setFullscreen(tabId, state === 'yes')
}

/** For a tab in the browser or floating in the picture */
export const togglePlayback = (tabId: string) => run(tabId, pageTogglePlayback)
export const toggleMute = (tabId: string) => run(tabId, pageToggleMute)
export const seek = (tabId: string, seconds: number) => run(tabId, pageSeek, seconds)

/** How long a site gets to go fullscreen after F before the plugin does it itself */
const F_KEY_WAIT_MS = 700

/**
 * Makes the page's video fullscreen the way the site would: presses F, which most players take, so the site lays out
 * its player for fullscreen itself and keeps it right when the tab or picture changes size. A site that doesn't take F
 * gets its video made fullscreen directly. With mark, it's undone when the picture shrinks or goes back to the browser.
 */
export const enterFullscreen = async (tabId: string, mark = false) => {
    const state = await run(tabId, pageFullscreenState)
    if (state === 'none' || state === undefined) return state
    if (state === 'video') {
        await backendService.sendKey(tabId, 'f').catch(() => { })
        await sleep(F_KEY_WAIT_MS)
        if (await run(tabId, pageIsFullscreen) !== 'yes') await run(tabId, pageForceFullscreen)
        await sleep(100)
    }
    const on = await run(tabId, pageIsFullscreen) === 'yes'
    setFullscreen(tabId, on)
    // A video that was fullscreen already is the user's, and stays that way
    if (on && mark && state === 'video') await run(tabId, pageMarkFilled)
    return on ? 'entered' : 'none'
}

export const exitFullscreen = async (tabId: string) => {
    setFullscreen(tabId, false)
    await run(tabId, pageUnfill)
    return run(tabId, pageExitFullscreen)
}

/** Fullscreen in or out. With mark, going in is undone when the picture shrinks or goes back to the browser. */
export const toggleFullscreen = async (tabId: string, mark = false) => {
    if (await run(tabId, pageIsFullscreen) === 'yes') return exitFullscreen(tabId)
    return enterFullscreen(tabId, mark)
}

/** Leaves fullscreen if the picture went into it */
export const unfillPicture = async (tabId: string) => {
    if (await run(tabId, pageUnfill) === 'exited') setFullscreen(tabId, false)
}

export interface MediaState {
    playing: boolean
    muted: boolean
    fullscreen: boolean
    hasMedia: boolean
}

export const getMediaState = async (tabId: string): Promise<MediaState | undefined> => {
    const json = await run(tabId, pageMediaState)
    try {
        return json ? JSON.parse(json) : undefined
    } catch {
        return undefined
    }
}

export const applyFloatingMedia = (tabId: string, media: FloatingMedia) => run(tabId, pageFloatingMedia, media)
export const restoreFloatingMedia = async (tabId: string) => {
    await unfillPicture(tabId)
    return run(tabId, pageFloatingMedia, { mute: false, volume: 1 })
}
