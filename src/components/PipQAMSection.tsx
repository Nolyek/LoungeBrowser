import { ButtonItem, PanelSection, PanelSectionRow, SliderField, ToggleField } from "decky-frontend-lib"
import { VFC } from "react"
import { backendService } from "../classes/BackendService"
import { PIP_MARGINS, PIP_SIZES, PipPosition, pipManager, pipPositionNames, usePip } from "../classes/PipManager"
import { openBrowser, setPictureEnabled } from "../lib/utils"

// Runs inside the page, so it can't use anything from outside its own body
const togglePlayback = () => {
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
                        onClick={() => backendService.runInTarget(handler.id, togglePlayback).catch(() => { })}
                    >
                        Play / Pause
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
