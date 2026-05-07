/**
 * Entry point. The plugin is consumed as a self-registering script:
 * importing this module registers the plugin against the JS9 global as a
 * side effect.
 *
 * Re-exports the public types so consumers can `import type { SimbadRow }`
 * if they want to introspect the data the plugin attaches to its shapes.
 */

import "./plugin";

export type { SimbadRow, SimbadQueryOptions, SimbadQueryResult } from "./simbad-tap";
export type { OverlayOptions } from "./overlay";
export type { ImageFov } from "./fov";
export { colorFor, styleFor, defaultColor } from "./style";
