# @onekiloparsec/js9-plugin-simbad

Private JS9 plugin: **CDS Simbad named-object overlay** for FITS/XISF images.

On every image display, the plugin computes the WCS field of view, queries
[Simbad TAP](https://simbad.cds.unistra.fr/simbad/sim-tap/) for known objects
inside that FOV, and renders coloured circles + labels into a dedicated
`simbad` shape layer. Pan / zoom / rotate keeps the labels glued to celestial
coordinates via JS9's existing FabricJS reprojection.

## Status

v0.1 — auto-load on image open, manual refresh button. Live re-query on
pan/zoom is intentionally deferred.

## Install (consumer side)

This package is published as a restricted package on GitHub Packages. The
host project must:

1. Be authenticated to `npm.pkg.github.com` for the `@onekiloparsec` scope
   (see GitHub's docs on PAT-based npm auth, or rely on the GitHub Actions
   `GITHUB_TOKEN` in CI with `packages: read`).
2. Install:

   ```sh
   npm install @onekiloparsec/js9-plugin-simbad
   ```

3. Inject the plugin script and host div into the JS9 page. With JS9's
   `loadJS9Runtime`, append the plugin to `pluginScripts` and add the host
   div alongside the other plugin divs:

   ```js
   await loadJS9Runtime({
     pluginScripts: [..., "plugins/external/simbad.js"]
   });
   ```

   ```html
   <div class="JS9Simbad" data-js9id="js9-display"></div>
   ```

   The plugin self-registers on script load; no further wiring is needed.

## How it works

- `imageFov(im)` — reads `im.raw.width / height` and the image's WCS to
  produce `(ra, dec, radius_deg)` for the visible field.
- `querySimbad(ra, dec, radius)` — POSTs an ADQL `CONTAINS(POINT, CIRCLE)`
  to the Simbad TAP endpoint and parses the TSV response into typed rows.
- `buildShapesForImage(rows, im)` — converts each Simbad row into one
  `circle` + one `text` shape, coloured by Simbad object type.
- `im.addShapes("simbad", shapes)` — JS9 owns the rest (FabricJS layer,
  reprojection on pan/zoom/rotate, click metadata).

## Configuration

Plugin options are not yet exposed via a public API — defaults are sensible
for typical FITS frames (≤ 200 labels, 11px sans-serif, 6px markers, 15s
query timeout, in-memory cache keyed by FOV).

If you need to point the plugin at a different Simbad endpoint or a CORS
proxy, edit the registration call directly for now (a public option API is
planned for v0.2).

## License

UNLICENSED. Internal use only — do not redistribute.
