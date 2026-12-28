import { DialogButton, Focusable, PanelSection, PanelSectionRow, SliderField, ToggleField } from "decky-frontend-lib"
import { ReactNode, VFC, useCallback, useEffect, useState } from "react"
import { MdForward10, MdFullscreen, MdFullscreenExit, MdOpenInBrowser, MdPause, MdPlayArrow, MdReplay10, MdVolumeOff, MdVolumeUp } from "react-icons/md"
import type BrowserTabHandler from "../classes/BrowserTabHandler"
import { PIP_MARGINS, PIP_SIZES, PipPosition, pipManager, pipPositionNames, usePip } from "../classes/PipManager"
import { openBrowser, setPictureEnabled } from "../lib/utils"
import { MediaState, SEEK_SECONDS, getMediaState, seek, toggleFullscreen, toggleMute, togglePlayback } from "../lib/media"

/** How often the remote checks the page, for its buttons to show what pressing them would do */
const STATE_CHECK_MS = 1000

const RemoteButton: VFC<{ icon: ReactNode, label: string, disabled?: boolean, onClick: () => void }> = ({ icon, label, disabled, onClick }) => (
    <DialogButton
        disabled={disabled}
        onClick={onClick}
        style={{
            flex: 1,
            minWidth: 0,
            height: '60px',
            padding: '4px 2px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '2px',
        }}
    >
        <div style={{ fontSize: '26px', lineHeight: 1, display: 'flex' }}>{icon}</div>
        <div style={{ fontSize: '11px', lineHeight: 1.1, whiteSpace: 'nowrap' }}>{label}</div>
    </DialogButton>
)

const RemoteRow: VFC<{ children: ReactNode }> = ({ children }) => (
    <Focusable flow-children='horizontal' style={{ display: 'flex', gap: '6px', width: '100%' }}>
        {children}
    </Focusable>
)

/** The floating tab's remote: playback on top, then sound, fullscreen and the way back to the browser */
const Remote: VFC<{ handler: BrowserTabHandler, expanded: boolean }> = ({ handler, expanded }) => {
    const [state, setState] = useState<MediaState>()
    const refresh = useCallback(() => {
        if (handler.hasTarget) getMediaState(handler.id).then(next => next && setState(next))
    }, [handler])
    useEffect(() => {
        refresh()
        const timer = setInterval(refresh, STATE_CHECK_MS)
        return () => clearInterval(timer)
    }, [refresh])
    const press = (action: () => Promise<unknown>) => () => { action().finally(refresh) }
    const disabled = !handler.hasTarget

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%' }}>
            <RemoteRow>
                <RemoteButton icon={<MdReplay10 />} label={`Back ${SEEK_SECONDS}`} disabled={disabled} onClick={press(() => seek(handler.id, -SEEK_SECONDS))} />
                <RemoteButton
                    icon={state?.playing ? <MdPause /> : <MdPlayArrow />}
                    label={state?.playing ? 'Pause' : 'Play'}
                    disabled={disabled}
                    onClick={press(() => togglePlayback(handler.id))}
                />
                <RemoteButton icon={<MdForward10 />} label={`Forward ${SEEK_SECONDS}`} disabled={disabled} onClick={press(() => seek(handler.id, SEEK_SECONDS))} />
            </RemoteRow>
            <RemoteRow>
                <RemoteButton
                    icon={state?.muted ? <MdVolumeOff /> : <MdVolumeUp />}
                    label={state?.muted ? 'Unmute' : 'Mute'}
                    disabled={disabled}
                    onClick={press(() => toggleMute(handler.id))}
                />
                {/* A fullscreen video in the small picture is too small to be worth it, so only while expanded */}
                {expanded && <RemoteButton
                    icon={state?.fullscreen ? <MdFullscreenExit /> : <MdFullscreen />}
                    label={state?.fullscreen ? 'Show Page' : 'Fullscreen'}
                    disabled={disabled}
                    onClick={press(() => toggleFullscreen(handler.id, true))}
                />}
                <RemoteButton icon={<MdOpenInBrowser />} label='Browser' onClick={() => openBrowser()} />
            </RemoteRow>
        </div>
    )
}

const sizeLabels = [
    { notchIndex: 0, label: 'S', value: PIP_SIZES[0] },
    { notchIndex: 1, label: 'M', value: PIP_SIZES[1] },
    { notchIndex: 2, label: 'L', value: PIP_SIZES[2] },
]
const marginLabels = [
    { notchIndex: 0, label: 'None', value: PIP_MARGINS[0] },
    { notchIndex: 1, label: 'M', value: PIP_MARGINS[1] },
    { notchIndex: 2, label: 'L', value: PIP_MARGINS[2] },
]

export const PipQAMSection: VFC = () => {
    const pip = usePip()
    const handler = pip.handler

    return (
        <PanelSection title='Picture in Picture'>
            <PanelSectionRow>
                <ToggleField
                    label='Picture in Picture'
                    description='Away from the browser, the tab you were on floats over everything else, games included. Opening the browser puts it back in its tab.'
                    checked={pip.enabled}
                    onChange={checked => setPictureEnabled(checked)}
                />
            </PanelSectionRow>
            {handler && <>
                <PanelSectionRow>
                    <div style={{ fontSize: '12px', opacity: 0.7, wordBreak: 'break-word', paddingBottom: '4px' }}>
                        {handler.tab.title || handler.browser.m_URLRequested}
                    </div>
                </PanelSectionRow>
                <PanelSectionRow>
                    <Remote handler={handler} expanded={pip.expanded} />
                </PanelSectionRow>
                <PanelSectionRow>
                    <ToggleField
                        label='Expand'
                        description='Fills almost the whole screen, with the video fullscreen.'
                        checked={pip.expanded}
                        onChange={checked => pipManager.setExpanded(checked)}
                    />
                </PanelSectionRow>
            </>}
            {pip.enabled && <>
                <PanelSectionRow>
                    <SliderField
                        label='Volume'
                        description="Of the page's own volume, to keep it under your game's."
                        value={pip.volume}
                        min={0}
                        max={100}
                        step={5}
                        showValue={true}
                        valueSuffix='%'
                        onChange={volume => pipManager.setVolume(volume)}
                    />
                </PanelSectionRow>
                <PanelSectionRow>
                    <ToggleField
                        label='Mute Floating Tabs'
                        description='A tab is muted while it floats, and gets its sound back in the browser.'
                        checked={pip.muteFloating}
                        onChange={checked => pipManager.setMuteFloating(checked)}
                    />
                </PanelSectionRow>
            </>}
            {pip.enabled && !pip.expanded && <>
                <PanelSectionRow>
                    <SliderField
                        label='Position'
                        description={pipPositionNames[pip.position]}
                        value={pip.position}
                        min={PipPosition.TopLeft}
                        max={PipPosition.Left}
                        step={1}
                        notchCount={pipPositionNames.length}
                        onChange={position => pipManager.setPosition(position)}
                    />
                </PanelSectionRow>
                <PanelSectionRow>
                    <SliderField
                        label='Size'
                        value={pip.size}
                        min={PIP_SIZES[0]}
                        max={PIP_SIZES[2]}
                        step={PIP_SIZES[1] - PIP_SIZES[0]}
                        notchCount={3}
                        notchTicksVisible={true}
                        notchLabels={sizeLabels}
                        onChange={size => pipManager.setSize(size)}
                    />
                </PanelSectionRow>
                <PanelSectionRow>
                    <SliderField
                        label='Margin'
                        value={pip.margin}
                        min={PIP_MARGINS[0]}
                        max={PIP_MARGINS[2]}
                        step={PIP_MARGINS[1] - PIP_MARGINS[0]}
                        notchCount={3}
                        notchTicksVisible={true}
                        notchLabels={marginLabels}
                        onChange={margin => pipManager.setMargin(margin)}
                    />
                </PanelSectionRow>
            </>}
        </PanelSection>
    )
}
