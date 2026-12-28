import { ButtonItem, PanelSection, PanelSectionRow, SliderField, ToggleField } from "decky-frontend-lib"
import { VFC } from "react"
import { PIP_MARGINS, PIP_SIZES, PipPosition, pipManager, pipPositionNames, usePip } from "../classes/PipManager"
import { openBrowser, setPictureEnabled } from "../lib/utils"
import { SEEK_SECONDS, seek, toggleFullscreen, toggleMute, togglePlayback } from "../lib/media"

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
                    <ButtonItem
                        layout='below'
                        disabled={!handler.hasTarget}
                        onClick={() => togglePlayback(handler.id)}
                    >
                        Play / Pause
                    </ButtonItem>
                </PanelSectionRow>
                <PanelSectionRow>
                    <ButtonItem layout='below' disabled={!handler.hasTarget} onClick={() => seek(handler.id, -SEEK_SECONDS)}>
                        Back {SEEK_SECONDS} Seconds
                    </ButtonItem>
                </PanelSectionRow>
                <PanelSectionRow>
                    <ButtonItem layout='below' disabled={!handler.hasTarget} onClick={() => seek(handler.id, SEEK_SECONDS)}>
                        Forward {SEEK_SECONDS} Seconds
                    </ButtonItem>
                </PanelSectionRow>
                <PanelSectionRow>
                    <ButtonItem layout='below' disabled={!handler.hasTarget} onClick={() => toggleMute(handler.id)}>
                        Mute / Unmute
                    </ButtonItem>
                </PanelSectionRow>
                <PanelSectionRow>
                    <ButtonItem
                        layout='below'
                        disabled={!handler.hasTarget}
                        description='Makes the video fill the picture, or puts the page back.'
                        onClick={() => toggleFullscreen(handler.id)}
                    >
                        Fullscreen Video
                    </ButtonItem>
                </PanelSectionRow>
                <PanelSectionRow>
                    <ToggleField
                        label='Expand'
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
                <PanelSectionRow>
                    <ToggleField
                        label='Fill Picture With Video'
                        description='A floating tab shows only its video, and the whole page again in the browser.'
                        checked={pip.fillVideo}
                        onChange={checked => pipManager.setFillVideo(checked)}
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
            {handler && <PanelSectionRow>
                <ButtonItem layout='below' onClick={() => openBrowser()}>
                    Open in Browser
                </ButtonItem>
            </PanelSectionRow>}
        </PanelSection>
    )
}
