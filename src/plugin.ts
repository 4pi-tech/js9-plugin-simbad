/**
 * JS9 plugin: Simbad named-object overlay.
 *
 * Registers as `JS9.Simbad`. Consumers add a host div like:
 *
 *   <div class="JS9Simbad" data-js9id="js9-display"></div>
 *
 * The init constructor stamps a small toolbar (enable checkbox + refresh
 * button + status line) into that div. On every `onimagedisplay`, the
 * plugin computes the FOV, queries Simbad, and renders the overlay into a
 * dedicated `simbad` shape layer.
 */

import { imageFov } from "./fov";
import { querySimbad, type SimbadQueryResult } from "./simbad-tap";
import { buildShapesForImage } from "./overlay";

const LAYER_NAME = "simbad";
const SHAPE_LAYER_OPTS: Record<string, unknown> = { strokeWidth: 1 };

interface PluginState {
    abort?: AbortController;
    enabled: boolean;
    statusEl?: HTMLElement;
    refreshBtn?: HTMLButtonElement;
    enableBox?: HTMLInputElement;
}

function ensureRegistered(): void {
    if (typeof JS9 === "undefined" || !JS9 || typeof JS9.RegisterPlugin !== "function") {
        // The plugin script may load before the JS9 runtime in pathological
        // setups. The runtime's bootstrap re-emits `JS9:init`; the consumer
        // can re-trigger script injection if needed. In practice
        // `loadJS9Runtime` injects the runtime first, then plugin scripts.
        // eslint-disable-next-line no-console
        console.warn(
            "[js9-plugin-simbad] JS9 global not available at script load; plugin not registered."
        );
        return;
    }

    JS9.RegisterPlugin("JS9", "Simbad", initInstance, {
        menuItem: "Simbad",
        winTitle: "Simbad",
        winDims: [320, 60],
        onimagedisplay: handleImageDisplay,
        onimageload: handleImageDisplay,
        onimageclose: handleImageClose
    });
}

function initInstance(this: JS9PluginInstance): void {
    const div = this.div;
    div.classList.add("JS9SimbadPlugin");
    div.style.padding = "0.35rem 0.5rem";
    div.style.font = "12px sans-serif";
    div.style.display = "flex";
    div.style.alignItems = "center";
    div.style.gap = "0.5rem";

    const enableLabel = document.createElement("label");
    enableLabel.style.display = "inline-flex";
    enableLabel.style.alignItems = "center";
    enableLabel.style.gap = "0.25rem";

    const enable = document.createElement("input");
    enable.type = "checkbox";
    enable.checked = true;
    enable.dataset.role = "enable";

    const enableText = document.createElement("span");
    enableText.textContent = "Simbad";
    enableLabel.appendChild(enable);
    enableLabel.appendChild(enableText);

    const refresh = document.createElement("button");
    refresh.type = "button";
    refresh.textContent = "Refresh";
    refresh.dataset.role = "refresh";

    const status = document.createElement("span");
    status.dataset.role = "status";
    status.style.color = "#444";

    div.appendChild(enableLabel);
    div.appendChild(refresh);
    div.appendChild(status);

    const state: PluginState = {
        enabled: true,
        statusEl: status,
        refreshBtn: refresh,
        enableBox: enable
    };
    (this as JS9PluginInstance & { simbadState?: PluginState }).simbadState = state;

    enable.addEventListener("change", () => {
        state.enabled = enable.checked;
        const im = this.display && this.display.image;
        if (!im) return;
        if (!state.enabled) {
            try {
                im.removeShapes(LAYER_NAME);
            } catch (_e) {
                /* layer may not exist yet */
            }
            setStatus(state, "off");
        } else {
            void runForImage(this, im, false);
        }
    });

    refresh.addEventListener("click", () => {
        const im = this.display && this.display.image;
        if (!im) return;
        void runForImage(this, im, true);
    });

    setStatus(state, "ready");
}

function getState(pinst: JS9PluginInstance): PluginState | undefined {
    return (pinst as JS9PluginInstance & { simbadState?: PluginState }).simbadState;
}

function setStatus(state: PluginState | undefined, msg: string): void {
    if (state && state.statusEl) {
        state.statusEl.textContent = msg;
    }
}

function handleImageDisplay(this: JS9PluginInstance, im: JS9Image): void {
    void runForImage(this, im, false);
}

function handleImageClose(this: JS9PluginInstance, _im: JS9Image): void {
    const state = getState(this);
    if (state && state.abort) {
        state.abort.abort();
        state.abort = undefined;
    }
    setStatus(state, "");
}

async function runForImage(
    pinst: JS9PluginInstance,
    im: JS9Image,
    force: boolean
): Promise<void> {
    const state = getState(pinst);
    if (!state || !state.enabled || !im) {
        return;
    }
    // Always clear before drawing the new overlay (or a fresh "no WCS"
    // status). This also handles the swap from one image to another.
    try {
        im.removeShapes(LAYER_NAME);
    } catch (_e) {
        /* layer may not exist yet — fine */
    }

    if (!im.validWCS()) {
        setStatus(state, "no WCS in image");
        return;
    }

    const fov = imageFov(im);
    if (!fov) {
        setStatus(state, "could not derive FOV");
        return;
    }

    if (state.abort) {
        state.abort.abort();
    }
    const ctrl = new AbortController();
    state.abort = ctrl;
    setStatus(state, "querying…");

    let result: SimbadQueryResult;
    try {
        result = await querySimbad(fov.ra, fov.dec, fov.radius, {
            force,
            signal: ctrl.signal
        });
    } catch (err) {
        setStatus(state, `simbad: ${err instanceof Error ? err.message : String(err)}`);
        return;
    }

    if (ctrl.signal.aborted) {
        // A newer call superseded this one — its handler will manage status.
        return;
    }
    state.abort = undefined;

    if (result.error) {
        setStatus(state, `simbad: ${result.error}`);
        return;
    }

    const { shapes, rendered, skipped } = buildShapesForImage(result.rows, im);
    if (shapes.length > 0) {
        try {
            im.addShapes(LAYER_NAME, shapes, SHAPE_LAYER_OPTS);
        } catch (err) {
            setStatus(
                state,
                `render error: ${err instanceof Error ? err.message : String(err)}`
            );
            return;
        }
    }
    const skippedSuffix = skipped > 0 ? ` (${skipped} off-image)` : "";
    const cacheSuffix = result.fromCache ? " · cached" : "";
    setStatus(state, `${rendered} object${rendered === 1 ? "" : "s"}${skippedSuffix}${cacheSuffix}`);
}

ensureRegistered();
