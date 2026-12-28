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

const run = (tabId: string, fn: () => string) => backendService.runInTarget(tabId, fn).catch(() => { })

/** For a tab in the browser or floating in the picture */
export const togglePlayback = (tabId: string) => run(tabId, pageTogglePlayback)
export const toggleFullscreen = (tabId: string) => run(tabId, pageToggleFullscreen)
export const toggleMute = (tabId: string) => run(tabId, pageToggleMute)
