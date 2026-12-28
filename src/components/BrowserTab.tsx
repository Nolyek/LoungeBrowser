import { Focusable, GamepadEvent, FooterLegendProps, GamepadButton, sleep, GamepadEventDetail } from "decky-frontend-lib";
import { VFC, useContext, useEffect, useRef } from "react";
import { BrowserContainer } from "./native-components/BrowserContainer";
import { TabManager } from "../classes/TabManager";
import { BrowserMountAnimationContext } from "./TabbedBrowser";
import { browserClasses } from '../lib/staticClasses';
import { backendService } from '../classes/BackendService';
import { usePip } from '../classes/PipManager';
import { returnFloatingTab } from '../lib/utils';
import { SEEK_SECONDS, checkFullscreen, exitFullscreen, seek, useFullscreen } from '../lib/media';
import { pipManager } from '../classes/PipManager';

// Runs inside the page, so it can't use anything from outside its own body
const pageHasTextFieldFocused = () => {
    const element: any = document.activeElement
    if (!element || element.disabled || element.readOnly) return false
    if (element.isContentEditable || element.tagName === 'TEXTAREA') return true
    return element.tagName === 'INPUT' && !/^(button|submit|reset|checkbox|radio|range|color|file|image|hidden)$/i.test(element.type)
}

const isTextFieldFocused = async (tabId: string) => {
    try {
        const res: any = await backendService.runInTarget(tabId, pageHasTextFieldFocused)
        return res?.success && res.result?.result?.result?.value === true
    } catch {
        return false
    }
}

const FULLSCREEN_CHECK_MS = 1000

interface BrowserTabProps {
    browser: any
    tabId: string
    tabManager: TabManager
    getNavNode: Function
    clearNavNode: Function
    focusableActionProps: FooterLegendProps
}

export const BrowserTab: VFC<BrowserTabProps> = (props: BrowserTabProps) => {
    const containerClass = 'focus-container';
    const { browser, tabId, tabManager, getNavNode, clearNavNode, focusableActionProps } = props
    const browserMountAnimation = useContext(BrowserMountAnimationContext)
    const floating = usePip().isFloating(tabId)
    const wasFloating = useRef(floating)
    // Every hook goes before the return below: React requires the same hooks on every render
    const fullscreen = useFullscreen(tabId)
    useEffect(() => {
        return () => clearNavNode()
    }, [])
    // Sites go in and out of fullscreen by themselves too (their own buttons, a video ending), so the tab on screen
    // checks its page, for B and the D-pad to know
    useEffect(() => {
        const timer = setInterval(() => {
            if (tabManager.activeTab === tabId && !pipManager.isFloating(tabId) && browser.m_browserView) checkFullscreen(tabId)
        }, FULLSCREEN_CHECK_MS)
        return () => clearInterval(timer)
    }, [])
    if (!browserMountAnimation.done) return <></>;

    // The page and the placeholder are different elements to focus
    if (wasFloating.current !== floating) {
        wasFloating.current = floating
        clearNavNode()
    }

    // Steam's browser container would hide the tab's page, or pull it back from the picture, so leave it out. The tab
    // comes back as soon as the browser is on screen, so this only shows for a moment.
    if (floating) {
        const placeholder = (
            <Focusable
                className={containerClass}
                noFocusRing={true}
                style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                {...focusableActionProps}
                onActivate={() => returnFloatingTab()}
                onOKActionDescription='Bring Back'
            >
                <div style={{ fontSize: '20px', fontWeight: 'bold' }}>Playing in picture in picture</div>
                <div style={{ opacity: 0.7 }}>Press A to bring it back to this tab.</div>
            </Focusable>
        )
        getNavNode(placeholder)
        return placeholder
    }

    const element = (
        <Focusable
            className={containerClass}
            noFocusRing={true}
            onGamepadFocus={async (evt: CustomEvent<GamepadEventDetail & { focusedNode?: NavNode }>) => {
                // @ts-ignore
                if (evt.target?.classList?.contains?.(containerClass)) { //only fire from top level element focused
                    await sleep(1); //defer is necessary so that focus tracks correctly
                    evt.detail.focusedNode?.BChildTakeFocus()
                }
            }}

            //A button
            onOKButton={async (evt: GamepadEvent) => {
                if (browser.m_gamepadBridge.GetGameInputSupportLevel().Value !== BrowserInputSupport.Full) {
                    // On a text field, open the keyboard again (after B closed it) instead of pressing Enter
                    if (await isTextFieldFocused(tabId)) {
                        browser.m_refKeyboard.ShowVirtualKeyboard()
                        return
                    }
                    SteamClient.Input.ControllerKeyboardSetKeyState(88, true)
                    SteamClient.Input.ControllerKeyboardSetKeyState(88, false)
                }
            }}

            onGamepadDirection={(evt: GamepadEvent) => {
                // With a video fullscreen, left and right skip through it
                if (fullscreen && (evt.detail.button === GamepadButton.DIR_LEFT || evt.detail.button === GamepadButton.DIR_RIGHT)) {
                    seek(tabId, evt.detail.button === GamepadButton.DIR_LEFT ? -SEEK_SECONDS : SEEK_SECONDS)
                    return
                }
                if (browser.m_gamepadBridge.GetGameInputSupportLevel().Value !== BrowserInputSupport.Full) {
                    switch (evt.detail.button) {
                        case GamepadButton.DIR_UP:
                            //page up
                            SteamClient.Input.ControllerKeyboardSetKeyState(75, true)
                            SteamClient.Input.ControllerKeyboardSetKeyState(75, false)
                            break
                        case GamepadButton.DIR_DOWN:
                            //page down
                            SteamClient.Input.ControllerKeyboardSetKeyState(78, true)
                            SteamClient.Input.ControllerKeyboardSetKeyState(78, false)
                            break
                        case GamepadButton.DIR_LEFT:
                            //arrow left
                            SteamClient.Input.ControllerKeyboardSetKeyState(80, true)
                            SteamClient.Input.ControllerKeyboardSetKeyState(80, false)
                            break
                        case GamepadButton.DIR_RIGHT:
                            //arrow right
                            SteamClient.Input.ControllerKeyboardSetKeyState(79, true)
                            SteamClient.Input.ControllerKeyboardSetKeyState(79, false)
                    }
                }
            }}
            {...focusableActionProps}
            // With a video fullscreen, B leaves fullscreen before it leaves the page
            {...(fullscreen ? { onCancelButton: () => exitFullscreen(tabId), onCancelActionDescription: 'Exit Fullscreen' } : {})}
        >
            <BrowserContainer
                browser={browser}
                className={browserClasses?.ExternalBrowserContainer}
                visible={tabManager.activeTab === tabId}
                hideForModals={true}
                external={true}
                displayURLBar={false}
                autoFocus={false}
            />
        </Focusable >
    )
    getNavNode(element)
    return element
}