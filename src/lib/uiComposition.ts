// From decky-pip by Ross Squires (https://github.com/rossimo/decky-pip), BSD-3-Clause: see LICENSES/decky-pip-BSD-3-Clause.txt.
// Copyright (c) 2024, Hypothetical Plugin Developer. Original Copyright (c) 2022-2024, Steam Deck Homebrew.
// Changed here: a lookup that finds nothing gives a hook that does nothing, instead of undefined.
import { findModuleChild } from "decky-frontend-lib";
import { warnN } from "./log";

/** How much of Steam's interface gamescope draws over a running game */
export enum UIComposition {
    Hidden = 0,
    Notification = 1,
    Overlay = 2,
    Opaque = 3,
    OverlayKeyboard = 4,
}

type UseUIComposition = (composition: UIComposition) => unknown

const found: UseUIComposition | undefined = (() => {
    try {
        return findModuleChild((m) => {
            if (typeof m !== "object") return undefined;
            for (let prop in m) {
                if (typeof m[prop] !== "function") continue;
                const source = m[prop].toString();
                if (
                    source.includes("AddMinimumCompositionStateRequest") &&
                    source.includes("ChangeMinimumCompositionStateRequest") &&
                    source.includes("RemoveMinimumCompositionStateRequest") &&
                    !source.includes("m_mapCompositionStateRequests")
                ) {
                    return m[prop];
                }
            }
        });
    } catch (e) {
        return undefined;
    }
})();

if (!found) warnN('Picture in Picture', "Steam's composition hook wasn't found, so the picture only shows while Steam's interface is on screen");

/** Keeps Steam's interface drawn over a running game while the calling component is mounted */
export const useUIComposition: UseUIComposition = found ?? (() => undefined);
