/**
 * Minimal ambient declaration of the JS9 runtime globals this plugin uses.
 * Hand-maintained on purpose: the plugin must not take a hard dependency on
 * the @onekiloparsec/js9 package — it consumes JS9 only at runtime via the
 * window-attached global.
 *
 * Keep this file narrow. Anything beyond what `plugin.ts` calls should not
 * leak in here.
 */

declare global {
    interface JS9PixToWCSResult {
        ra: number;
        dec: number;
        sys: string;
        str: string;
    }

    interface JS9WCSToPixResult {
        x: number;
        y: number;
        str: string;
    }

    interface JS9Image {
        validWCS(): boolean;
        raw: { width: number; height: number; wcs?: unknown };
        display: { id: string };
        layers?: Record<string, unknown>;
        addShapes(
            layer: string,
            shapes: JS9ShapeSpec[] | JS9ShapeSpec | string,
            opts?: Record<string, unknown>
        ): unknown;
        removeShapes(layer: string, selection?: unknown): void;
    }

    interface JS9ShapeSpec {
        shape: "circle" | "box" | "ellipse" | "line" | "point" | "polygon" | "text";
        x: number;
        y: number;
        radius?: number;
        width?: number;
        height?: number;
        color?: string;
        strokeWidth?: number;
        text?: string;
        fontSize?: number;
        fontFamily?: string;
        data?: Record<string, unknown>;
    }

    interface JS9PluginInstance {
        div: HTMLElement;
        divjq: unknown;
        id: string;
        display: { id: string; image?: JS9Image };
        plugin: unknown;
        // The plugin is free to attach its own state to the instance.
        [key: string]: unknown;
    }

    interface JS9PluginOpts {
        menuItem?: string;
        winTitle?: string;
        winDims?: [number, number];
        help?: string;
        onimagedisplay?: (this: JS9PluginInstance, im: JS9Image) => void;
        onimageload?: (this: JS9PluginInstance, im: JS9Image) => void;
        onimageclose?: (this: JS9PluginInstance, im: JS9Image) => void;
    }

    interface JS9Namespace {
        RegisterPlugin(
            xclass: string,
            xname: string,
            init: (this: JS9PluginInstance) => void,
            opts: JS9PluginOpts
        ): void;
        PixToWCS(
            x: number,
            y: number,
            opts?: { display?: string }
        ): JS9PixToWCSResult | undefined;
        WCSToPix(
            ra: number,
            dec: number,
            opts?: { display?: string }
        ): JS9WCSToPixResult | null;
        GetImage(opts?: { display?: string }): JS9Image | undefined;
    }

    // eslint-disable-next-line no-var
    var JS9: JS9Namespace;
}

export {};
