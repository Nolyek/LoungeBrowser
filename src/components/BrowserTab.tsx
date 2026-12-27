import { Focusable, GamepadEvent, FooterLegendProps, GamepadButton, sleep, GamepadEventDetail } from "decky-frontend-lib";
import { VFC, useContext, useEffect, useRef } from "react";
import { BrowserContainer } from "./native-components/BrowserContainer";
import { TabManager } from "../classes/TabManager";
import { BrowserMountAnimationContext } from "./TabbedBrowser";
import { browserClasses } from '../lib/staticClasses';
import { backendService } from '../classes/BackendService';
import { usePip } from '../classes/PipManager';
import { endPip } from '../lib/utils';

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

/** Runs focus once the placeholder is on screen, a moment later and again a bit after, in case Steam's tab bar takes it back */
const FocusWhenShown: VFC<{ focus: () => void }> = ({ focus }) => {
    useEffect(() => {
        const timers = [50, 300].map(ms => setTimeout(focus, ms))
        return () => timers.forEach(clearTimeout)
    }, [])
    return null
}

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
    // True when the browser opened on this tab while it floated, as opposed to it starting to float while on screen
    const floatingWhenOpened = useRef(floating).current
    // Every hook goes before the return below: React requires the same hooks on every render
    useEffect(() => {
        return () => clearNavNode()
    }, [])
    if (!browserMountAnimation.done) return <></>;

    // The page and the placeholder are different elements to focus
    if (wasFloating.current !== floating) {
        wasFloating.current = floating
        clearNavNode()
    }

    // Steam's browser container would hide the tab's page, or pull it back from the picture, so leave it out
    if (floating) {
        const placeholder = (
            <Focusable
                className={containerClass}
                noFocusRing={true}
                style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                {...focusableActionProps}
                onActivate={() => endPip()}
                onOKActionDescription='Bring Back'
            >
                <div style={{ fontSize: '20px', fontWeight: 'bold' }}>Playing in picture in picture</div>
                <div style={{ opacity: 0.7 }}>Press A to bring it back to this tab.</div>
                {/* Steam focuses the tab bar when the browser opens, and a tab's page pulls focus in by itself, so the
                    placeholder has to as well, or A does nothing until you press down. Not when the picture starts
                    from Quick Access with the browser behind it, which would take focus away from Quick Access. */}
                {floatingWhenOpened && <FocusWhenShown focus={() => {
                    if (tabManager.activeTab === tabId) tabManager.getActiveTabHandler()?.focusPage()
                }} />}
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