import { ButtonItem, PanelSection, PanelSectionRow, SliderField, ToggleField } from "decky-frontend-lib"
import { VFC } from "react"
import { backendService } from "../classes/BackendService"
import { PIP_MARGINS, PIP_SIZES, PipPosition, pipManager, pipPositionNames, usePip } from "../classes/PipManager"
import { tabManager } from "../classes/TabManager"
import { status } from "../pluginState"
import { endPip, startPip } from "../lib/utils"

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

const FloatOnLeaveToggle: VFC<{ on: boolean }> = ({ on }) => (
    <PanelSectionRow>
        <ToggleField
            label='Float When Leaving Browser'
            description='Leaving the browser floats the tab you were on. Opening the browser puts it back.'
            checked={on}
            onChange={checked => pipManager.setFloatOnLeave(checked)}
        />
    </PanelSectionRow>
)

export const PipQAMSection: VFC = () => {
    const pip = usePip()
    const handler = pip.handler

    if (!handler) {
        return (
            <PanelSection title='Picture in Picture'>
                {status.running && <PanelSectionRow>
                    <ButtonItem
                        layout='below'
                        disabled={tabManager.tabHandlers.length === 0}
                        description='Floats the current tab over everything else, so you can watch it while you play.'
                        onClick={() => startPip()}
                    >
                        Float Current Tab
                    </ButtonItem>
                </PanelSectionRow>}
                <FloatOnLeaveToggle on={pip.floatOnLeave} />
            </PanelSection>
        )
    }

    return (
        <PanelSection title='Picture in Picture'>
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
            {!pip.expanded && <>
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
            <PanelSectionRow>
                <ButtonItem layout='below' onClick={() => endPip()}>
                    Back to Tab
                </ButtonItem>
            </PanelSectionRow>
            <PanelSectionRow>
                <ButtonItem layout='below' description='The tab stays open in the browser.' onClick={() => endPip(true)}>
                    Stop Picture in Picture
                </ButtonItem>
            </PanelSectionRow>
            <FloatOnLeaveToggle on={pip.floatOnLeave} />
        </PanelSection>
    )
}
