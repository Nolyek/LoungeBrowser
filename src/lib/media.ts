import { useEffect, useState } from 'react'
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
 * Leaves fullscreen, or makes the page's main video fill the tab: the playing one first, then the largest. The video's
 * player goes fullscreen rather than the bare video when it's about the same size, so the site's controls and subtitles come
 * along. A page with no video of its own fills the tab with its largest embedded frame, such as a YouTube embed.
 */
const pageToggleFullscreen = () => {
    if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => { })
        return 'exited'
    }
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
    /** Fill the picture with the video */
    fill: boolean
    /** Keep it muted */
    mute: boolean
    /** Its volume, as a share of what the page had */
    volume: number
}

/**
 * Keeps a floating page as the picture's settings ask, and undoes only what it did itself: called with nothing set,
 * as when the tab goes back to the browser, it puts the page back as it was. Each thing is done once per page, so a
 * new page gets it, and changing it by hand in the picture (with Mute / Unmute or Fullscreen Video) sticks.
 */
const pageFloatingMedia = ({ fill, mute, volume }: FloatingMedia) => {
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

    if (fill && !w.__loungeBrowserFilled && !document.fullscreenElement) {
        const videos = Array.from(document.querySelectorAll('video'))
            .map(video => ({ video, area: video.getBoundingClientRect().width * video.getBoundingClientRect().height }))
            .filter(v => v.area > 0)
            .sort((a, b) => Number(!b.video.paused) - Number(!a.video.paused) || b.area - a.area)
        const video = videos[0]?.video
        if (video) {
            const own = video.getBoundingClientRect()
            let target: Element = video
            const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(6, b * 0.03)
            for (let el = video.parentElement; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
                const r = el.getBoundingClientRect()
                if (r.width > own.width && !near(r.width, own.width) || r.height > own.height && !near(r.height, own.height)) break
                if (near(r.width, own.width) && near(r.height, own.height)) target = el
            }
            target.requestFullscreen?.().then(() => { w.__loungeBrowserFilled = true }).catch(() => { })
        }
    } else if (!fill && w.__loungeBrowserFilled) {
        delete w.__loungeBrowserFilled
        if (document.fullscreenElement) document.exitFullscreen().catch(() => { })
    }
    return 'ok'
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

export const toggleFullscreen = async (tabId: string) => {
    const result = await run(tabId, pageToggleFullscreen)
    if (result === 'entered') setFullscreen(tabId, true)
    else if (result === 'exited') setFullscreen(tabId, false)
    return result
}

export const exitFullscreen = async (tabId: string) => {
    setFullscreen(tabId, false)
    return run(tabId, pageExitFullscreen)
}

export const applyFloatingMedia = (tabId: string, media: FloatingMedia) => run(tabId, pageFloatingMedia, media)
export const restoreFloatingMedia = (tabId: string) => run(tabId, pageFloatingMedia, { fill: false, mute: false, volume: 1 })
