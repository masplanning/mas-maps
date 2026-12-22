// ============================================================
// ELMHURST & JACKSON HEIGHTS CULTURAL ASSET MAP
// ============================================================
//
// Files for this map:
//   content.js  - panel text and walk names (edit words there)
//   config.js   - THIS FILE: map settings + map behavior
//   panel.js    - side panel / bottom sheet, list, info cards
//   panel.css   - panel styles
//
// Part 1 (mapConfig) works like every other map's config.js.
//
// Part 2 (MAP-SPECIFIC EXTRAS, bottom of this file) adds features
// the shared map.js does not have, for THIS map only:
//   - a colored dot for each category
//   - place names on the map when zoomed in
//   - walk filter: shows the route, highlights its main stops
//     (listed in content.js) and fades everything else
//   - category filtering
//   - optional districts and corridors layers
//   - hover grow, selected-point ring, fit to points
//   - zoom limits and a lighter, gray version of the basemap
// It exposes a small "window.camMap" toolkit used by panel.js.
// Nothing in /shared is changed.
// ============================================================

(function () {

    // ========================================================
    // SETTINGS — edit these to restyle the map
    // ========================================================

    const DATA_FILE = "./data/cultural-assets.geojson";

    // One entry per Category value (must match the data exactly).
    // "key" is a short internal name used for dot images.
    // Blue, orange, green and yellow are the MAS colors.
    const CATEGORIES = [
        { value: "Culture & Community",                 key: "culture",      color: "#589BD4" },
        { value: "Faith Centers",                       key: "faith",        color: "#F15F22" },
        { value: "Housing",                             key: "housing",      color: "#F6698C" },
        { value: "Parks and Open Space",                key: "parks",        color: "#73BB44" },
        { value: "Public Institutions & Infrastructure", key: "institutions", color: "#FFCA09" },
        { value: "Small Businesses",                    key: "business",     color: "#9A80B3" }
    ];

    // Places left out when the map zooms to show everything, because
    // they are far from the rest (they are still on the map + list).
    // 13 = Queens Pride House, in Kew Gardens
    const OVERVIEW_SKIP_IDS = [13];

    const SYMBOL = {
        size: 16,
        halo: 1,             // white edge around each dot (0 = none)

        // Smaller when zoomed out, so busy blocks overlap less
        overviewScale: 0.78, // size at overviewZoom and below
        overviewZoom: 13.5,
        fullZoom: 15.5,      // full size from this zoom in

        // Opacity of places that are not on the selected walk
        fadedOpacity: 0.2,

        // Hover effect: how much larger a symbol grows, and how
        // long the grow takes (ms)
        hoverScale: 1.3,
        hoverDuration: 120,

        // Ring drawn around the selected point
        selectedRingColor: "#2E2B29"
    };

    // Place names on the map
    const LABELS = {
        minZoom: 15.5,       // names appear from this zoom in
                             // (a selected walk names its stops at any zoom)
        size: 12,
        color: "#000000",
        font: ["Noto Sans Bold"]
    };

    // Optional areas. Set a file path to turn a layer on, e.g.
    // districtsFile: "./data/districts.geojson"
    // Each feature should have "Name" and (optionally) "Description".
    const AREAS = {
        districtsFile: null,     // polygons
        corridorsFile: null,     // lines
        color: "#615D59",
        districtFillOpacity: 0.1,
        corridorWidth: 8,
        corridorOpacity: 0.25,
        visibleOnLoad: true
    };

    // Walking routes and the IBX line (all drawn under the points).
    const ROUTES = {
        // One line file per walk; the number matches "number" in
        // content.js (1 = Walk A, 2 = Walk B, ...).
        walkFiles: {
            1: "./data/walk-1.geojson",
            2: "./data/walk-2.geojson",
            3: "./data/walk-3.geojson",
            4: "./data/walk-4.geojson",
            5: "./data/walk-5.geojson"
        },
        walkColor: "#000000",        // selected walk's route
        walkWidth: 3.5,
        walkCasing: "#ffffff",       // white edge so it reads over streets
        walkAllColor: "#615D59",     // all routes, when "All" is selected
        walkAllWidth: 2,
        walkAllOpacity: 0.45,

        ibxFile: "./data/ibx-corridor.geojson",
        ibxStationsFile: "./data/ibx-stations.geojson",
        ibxColor: "#555555",         // dark gray
        ibxCasing: null,             // edge color around the line (null = none)
        ibxStationRadius: 6.5,       // a bit wider than the line so stops read
        ibxStationStroke: 0,         // station outline width (0 = none)
        ibxStationStrokeColor: "#2E2B29",
        ibxWidth: 4,
        ibxStationLabelsMinZoom: 13.5,
        ibxLabelColor: "#000000",    // route + terminus names
        ibxLabelSize: 13,
        ibxLabelsMinZoom: 11.5
    };

    // Basemap look (this map only).
    const BASEMAP = {
        grayscale: true,      // remove color (parks, water, etc.)
        lighten: 0.3,         // 0 = unchanged, 1 = white
        lightenLabels: 0.15,  // labels lightened less so they stay readable
        hidePools: true,      // hide backyard swimming pools (read as stray dots)

        // Building footprints
        buildingsMinZoom: 16,          // appear from this zoom in
                                       // (~14 = neighborhood, ~16 = a block or two)
        buildingFill: "#e6e6e6",       // footprint color
        buildingStroke: "#ffffff",     // outline color
        buildingStrokeWidth: 0.75      // outline thickness (px)
    };

    // Zoom limits: zoomed out no further than all of NYC,
    // zoomed in no further than building level.
    const NYC_BOUNDS = [[-74.2591, 40.4774], [-73.7004, 40.9176]];
    const PAN_MARGIN = { lon: 0.6, lat: 0.35 };   // how far past NYC you can pan
    const MAX_ZOOM = 18;
    const FIT_MAX_ZOOM = 16.5;

    // Walk letters, names and main stops (from content.js)
    const WALKS = ((window.CAM_CONTENT && window.CAM_CONTENT.walks) || []);


    // ========================================================
    // PART 1: STANDARD MAP CONFIG
    // ========================================================

    const LAYER_ID = "cultural_assets";
    const HIT_LAYER_ID = "cultural_assets_hit";
    const FOCUS_LAYER_ID = "cultural_assets_focus";
    const STOP_SPACE_LAYER_ID = "cultural_assets_stop_space";
    const LABEL_LAYER_ID = "cultural_assets_label";
    const RING_LAYER_ID = "cultural_assets_selected";
    const SOURCE_ID = `${LAYER_ID}_source`;   // name map.js gives the data source
    const ID_FIELD = "OBJECTID";              // unique id per point

    // Picks the symbol image for each point, e.g. "cam-culture"
    const iconExpression = [
        "concat",
        "cam-",
        ["match", ["get", "Category"],
            ...CATEGORIES.flatMap((c) => [c.value, c.key]),
            "other"
        ]
    ];

    window.mapConfig = {

        // Fallback view; replaced by "fit to points" once data loads.
        center: [-73.8858, 40.7465],
        zoom: 14.5,

        // No floating legend: the legend lives in the side panel
        // (panel.js), and info cards replace pop-ups.

        layers: [

            // 1. INVISIBLE TAP TARGETS
            // Larger, transparent circles under each symbol so
            // small points are easy to click / tap on phones.
            {
                id: HIT_LAYER_ID,
                sourceId: LAYER_ID,
                name: "Cultural Assets (tap targets)",
                file: DATA_FILE,
                type: "circle",
                interactive: true,

                style: {
                    color: "rgba(0, 0, 0, 0)",
                    radius: 16
                }
            },

            // 2. CATEGORY SYMBOLS
            {
                id: LAYER_ID,
                sourceId: LAYER_ID,
                name: "Cultural Assets",
                file: DATA_FILE,
                type: "symbol",
                interactive: false,

                style: {
                    icon: iconExpression,
                    iconSize: 1
                }
            }
        ]
    };


    // ========================================================
    // PART 2: MAP-SPECIFIC EXTRAS
    // Runs after shared/js/map.js has created the map.
    // ========================================================

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");


    // ----------------------------------------------------
    // SYMBOL DRAWING
    // ----------------------------------------------------

    // Draws one dot on a canvas: solid color, optional white edge.
    function drawSymbol(color, ratio, scale) {

        ratio = ratio || 2;
        scale = scale || 1;

        const size = SYMBOL.size * scale;
        const halo = SYMBOL.halo * scale;

        const pad = halo + 1;
        const box = size + pad * 2;

        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = Math.ceil(box * ratio);

        const ctx = canvas.getContext("2d");
        ctx.scale(ratio, ratio);

        ctx.beginPath();
        ctx.arc(box / 2, box / 2, size / 2, 0, Math.PI * 2);
        if (halo > 0) {
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = halo * 2;
            ctx.stroke();
        }
        ctx.fillStyle = color;
        ctx.fill();

        canvas.style.width = canvas.style.height = `${box}px`;
        return canvas;
    }

    function addCanvasImage(map, id, canvas, ratio) {
        if (map.hasImage(id)) {
            return;
        }
        const image = canvas
            .getContext("2d")
            .getImageData(0, 0, canvas.width, canvas.height);
        map.addImage(id, image, { pixelRatio: ratio });
    }


    // ----------------------------------------------------
    // BASEMAP: GRAY + LIGHTER
    // Rewrites the colors in this page's copy of the basemap
    // style. Other maps are not affected.
    // ----------------------------------------------------

    function parseColor(text) {

        let m = /^#([0-9a-f]{3,8})$/i.exec(text);
        if (m) {
            let hex = m[1];
            if (hex.length <= 4) {
                hex = hex.split("").map((ch) => ch + ch).join("");
            }
            return {
                r: parseInt(hex.slice(0, 2), 16),
                g: parseInt(hex.slice(2, 4), 16),
                b: parseInt(hex.slice(4, 6), 16),
                a: hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1
            };
        }

        m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(text);
        if (m) {
            return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
        }

        m = /^hsla?\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(text);
        if (m) {
            const h = +m[1] / 360, s = +m[2] / 100, l = +m[3] / 100;
            const f = (n) => {
                const k = (n + h * 12) % 12;
                const a = s * Math.min(l, 1 - l);
                return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
            };
            return { r: f(0), g: f(8), b: f(4), a: m[4] === undefined ? 1 : +m[4] };
        }

        return null;
    }

    function adjustColor(text, lighten) {

        const col = parseColor(text);
        if (!col) {
            return text;
        }

        let { r, g, b } = col;

        if (BASEMAP.grayscale) {
            r = g = b = 0.299 * r + 0.587 * g + 0.114 * b;
        }

        r += (255 - r) * lighten;
        g += (255 - g) * lighten;
        b += (255 - b) * lighten;

        return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${col.a})`;
    }

    // Walks through a paint value (plain color or expression)
    // and adjusts every color string in it.
    function adjustValue(value, lighten) {
        if (typeof value === "string") {
            return adjustColor(value, lighten);
        }
        if (Array.isArray(value)) {
            return value.map((v) => adjustValue(v, lighten));
        }
        if (value && typeof value === "object" && Array.isArray(value.stops)) {
            return {
                ...value,
                stops: value.stops.map(([z, v]) => [z, adjustValue(v, lighten)])
            };
        }
        return value;
    }

    function restyleBasemap(map) {

        map.getStyle().layers.forEach((layer) => {

            if (layer.id.startsWith(LAYER_ID) || layer.id.startsWith("cam_")) {
                return;   // leave our own layers alone
            }

            // Building footprints: only when zoomed in
            if (layer["source-layer"] === "building") {
                map.setLayerZoomRange(
                    layer.id,
                    Math.max(BASEMAP.buildingsMinZoom, layer.minzoom || 0),
                    layer.maxzoom ?? 24
                );
            }

            // Swimming pools: make them invisible (rivers, lakes etc. stay)
            if (BASEMAP.hidePools && layer["source-layer"] === "water" && layer.type === "fill") {
                const opacity = (layer.paint && layer.paint["fill-opacity"]) ?? 1;
                map.setPaintProperty(layer.id, "fill-opacity", [
                    "case",
                    ["==", ["get", "class"], "swimming_pool"], 0,
                    typeof opacity === "number" ? opacity : 1
                ]);
            }

            if (layer.type === "raster" && BASEMAP.grayscale) {
                map.setPaintProperty(layer.id, "raster-saturation", -1);
            }

            const paint = layer.paint || {};

            Object.keys(paint).forEach((prop) => {

                if (!prop.endsWith("-color")) {
                    return;
                }

                const lighten = prop.startsWith("text-")
                    ? BASEMAP.lightenLabels
                    : BASEMAP.lighten;

                try {
                    map.setPaintProperty(
                        layer.id,
                        prop,
                        adjustValue(paint[prop], lighten)
                    );
                } catch (error) {
                    // Skip anything the style doesn't accept
                }
            });
        });

        styleBuildings(map);
    }

    // Building footprints: set fill color and add a white outline
    // (only from BASEMAP.buildingsMinZoom in).
    function styleBuildings(map) {

        const layers = map.getStyle().layers;

        const buildingLayers = layers.filter(
            (l) => l["source-layer"] === "building" && l.type === "fill"
        );

        buildingLayers.forEach((layer) => {

            map.setPaintProperty(layer.id, "fill-color", BASEMAP.buildingFill);
            map.setPaintProperty(layer.id, "fill-outline-color", BASEMAP.buildingStroke);

            const outlineId = `${layer.id}-cam-outline`;
            if (map.getLayer(outlineId)) {
                return;
            }

            // Put the outline directly above the footprint fill
            const index = layers.findIndex((l) => l.id === layer.id);
            const next = layers[index + 1];

            map.addLayer({
                id: outlineId,
                type: "line",
                source: layer.source,
                "source-layer": "building",
                minzoom: BASEMAP.buildingsMinZoom,
                paint: {
                    "line-color": BASEMAP.buildingStroke,
                    "line-width": BASEMAP.buildingStrokeWidth
                }
            }, next ? next.id : undefined);
        });
    }

    // Smallest zoom at which all of NYC still fills the screen.
    function updateMinZoom(map) {
        const camera = map.cameraForBounds(NYC_BOUNDS, { padding: 10 });
        if (camera && isFinite(camera.zoom)) {
            map.setMinZoom(Math.max(camera.zoom, 0));
        }
    }


    // ----------------------------------------------------
    // DATA: ids for each point, and the walks it is a main stop on
    // ----------------------------------------------------

    function walkLetter(number) {
        const walk = WALKS.find((w) => String(w.number) === String(number));
        return walk ? walk.letter : String(number);
    }

    function prepareData(geojson) {

        const assets = [];

        geojson.features.forEach((f) => {

            const p = f.properties || {};
            const id = Number(p[ID_FIELD]);

            // Main stops are listed per walk in content.js
            const letters = WALKS
                .filter((w) => (w.stops || []).includes(id))
                .map((w) => w.letter);

            f.id = id;                       // lets the map track each point

            assets.push({
                id: id,
                name: p.Name || "(Unnamed)",
                category: p.Category,
                walks: letters,
                coordinates: f.geometry && f.geometry.coordinates,
                properties: p
            });
        });

        return assets;
    }


    // ----------------------------------------------------
    // TOOLKIT FOR panel.js
    // ----------------------------------------------------

    const listeners = {};
    let resolveReady;

    const camMap = {
        categories: CATEGORIES,
        walks: WALKS,
        symbol: SYMBOL,
        areaSettings: AREAS,
        drawSymbol: drawSymbol,
        ready: new Promise((resolve) => { resolveReady = resolve; }),

        // panel.js replaces this so fits leave room for the panel
        getViewPadding: () => ({ top: 50, right: 50, bottom: 50, left: 50 }),

        on(event, callback) {
            (listeners[event] = listeners[event] || []).push(callback);
        }
    };

    function emit(event, value) {
        (listeners[event] || []).forEach((cb) => cb(value));
    }

    window.camMap = camMap;


    document.addEventListener("DOMContentLoaded", () => {

        // "map" is created by shared/js/map.js
        if (typeof map === "undefined") {
            return;
        }


        // ----------------------------------------------------
        // ZOOM + PAN LIMITS
        // ----------------------------------------------------

        map.setMaxZoom(MAX_ZOOM);
        map.setMaxBounds([
            [NYC_BOUNDS[0][0] - PAN_MARGIN.lon, NYC_BOUNDS[0][1] - PAN_MARGIN.lat],
            [NYC_BOUNDS[1][0] + PAN_MARGIN.lon, NYC_BOUNDS[1][1] + PAN_MARGIN.lat]
        ]);
        updateMinZoom(map);
        map.on("resize", () => updateMinZoom(map));


        // ----------------------------------------------------
        // BASEMAP RESTYLE (as soon as the basemap style arrives)
        // ----------------------------------------------------

        if (map.isStyleLoaded()) {
            restyleBasemap(map);
        } else {
            map.once("style.load", () => restyleBasemap(map));
        }


        // ----------------------------------------------------
        // SYMBOL IMAGES (created when the map first asks for one)
        // ----------------------------------------------------

        map.on("styleimagemissing", (e) => {

            const ratio = 4;   // extra resolution so symbols stay crisp

            const symbol = /^cam-([a-z]+)$/.exec(e.id);
            if (symbol) {
                const category =
                    CATEGORIES.find((c) => c.key === symbol[1]) ||
                    { color: "#999999" };
                addCanvasImage(
                    map,
                    e.id,
                    drawSymbol(category.color, ratio),
                    ratio
                );
            }
        });


        // ----------------------------------------------------
        // AFTER LOAD
        // (map.js adds the source + layers in its own "load"
        //  step, which runs before this one)
        // ----------------------------------------------------

        map.on("load", () => {

            const FADE = SYMBOL.fadedOpacity;
            const lifted = ["boolean", ["feature-state", "lifted"], false];
            const dimmed = ["boolean", ["feature-state", "dim"], false];

            // Main symbols: hidden while "lifted" onto the focus
            // layer; faded when not on the selected walk.
            // Dots always show; names move or drop out to avoid them
            map.setLayoutProperty(LAYER_ID, "icon-ignore-placement", false);
            map.setLayoutProperty(LAYER_ID, "icon-size", [
                "interpolate", ["linear"], ["zoom"],
                SYMBOL.overviewZoom, SYMBOL.overviewScale,
                SYMBOL.fullZoom, 1
            ]);
            map.setPaintProperty(LAYER_ID, "icon-opacity",
                ["case", lifted, 0, dimmed, FADE, 1]);

            // Ring around the selected point (under the symbols)
            map.addLayer({
                id: RING_LAYER_ID,
                type: "circle",
                source: SOURCE_ID,
                filter: ["==", ["to-number", ["id"], -1], -1],
                paint: {
                    "circle-radius": 15,
                    "circle-color": "rgba(255, 255, 255, 0.85)",
                    "circle-stroke-color": SYMBOL.selectedRingColor,
                    "circle-stroke-width": 2
                }
            }, LAYER_ID);

            // Place names (placed after the dots, so they avoid them)
            map.addLayer({
                id: LABEL_LAYER_ID,
                type: "symbol",
                source: SOURCE_ID,
                minzoom: LABELS.minZoom,
                layout: {
                    "text-field": ["get", "Name"],
                    "text-font": LABELS.font,
                    "text-size": LABELS.size,
                    "text-max-width": 10,
                    "text-line-height": 1.1,
                    "text-variable-anchor": ["left", "right", "top", "bottom"],
                    "text-radial-offset": 1.1,
                    "text-justify": "auto"
                },
                paint: {
                    "text-color": LABELS.color,
                    "text-halo-color": "#ffffff",
                    "text-halo-width": 1.5
                }
            }, LAYER_ID);

            // Invisible copies of a selected walk's dots: they reserve
            // space so one stop's name never covers another stop
            map.addLayer({
                id: STOP_SPACE_LAYER_ID,
                type: "symbol",
                source: SOURCE_ID,
                filter: ["==", ["to-number", ["id"], -1], -1],
                layout: {
                    "icon-image": iconExpression,
                    "icon-allow-overlap": true
                },
                paint: { "icon-opacity": 0 }
            });

            // Hovered / selected symbols, drawn larger on top
            map.addLayer({
                id: FOCUS_LAYER_ID,
                type: "symbol",
                source: SOURCE_ID,
                filter: ["in", ["to-number", ["id"], -1], ["literal", []]],
                layout: {
                    "icon-image": iconExpression,
                    "icon-size": SYMBOL.hoverScale,
                    "icon-allow-overlap": true,
                    "icon-ignore-placement": true
                },
                paint: {
                    "icon-opacity": ["case", dimmed, 0.6, 1]
                }
            });

            // Optional districts / corridors
            loadAreas(map);

            // Walking routes + IBX
            loadRoutes(map);

            // Data: add ids + walks, then hand to the panel
            fetch(DATA_FILE)
                .then((response) => response.json())
                .then((geojson) => {
                    state.assets = prepareData(geojson);
                    state.byId = new Map(state.assets.map((a) => [a.id, a]));

                    const source = map.getSource(SOURCE_ID);
                    if (source) {
                        source.setData(geojson);
                    }

                    resolveReady({ assets: state.assets });
                })
                .catch((error) => console.error("Could not load point data:", error));

            setupPointerEvents(map);
        });


        // ----------------------------------------------------
        // FILTERING, HIGHLIGHTS, CAMERA
        // ----------------------------------------------------

        const state = {
            assets: [],
            byId: new Map(),
            categoryFilter: ["literal", CATEGORIES.map((c) => c.value)],
            hovered: null,       // under the mouse on the map
            highlighted: null,   // hovered / focused in the list
            selected: null,      // card open
            liftedIds: [],
            animation: null,
            walk: null,
            routeCoords: {}      // walk letter -> route coordinates
        };

        function categoryFilterExpression() {
            return ["in", ["get", "Category"], state.categoryFilter];
        }

        // Applies walk + category filters.
        //   walk: a walk letter ("B") or null for all walks
        //   categories: list of Category values to show
        // Returns the ids that match both.
        camMap.applyFilters = function ({ walk, categories }) {

            state.categoryFilter = ["literal", categories];
            const filter = categoryFilterExpression();

            [LAYER_ID, HIT_LAYER_ID, FOCUS_LAYER_ID, RING_LAYER_ID].forEach((id) => {
                if (!map.getLayer(id)) {
                    return;
                }
                const base = id === FOCUS_LAYER_ID
                    ? ["in", ["to-number", ["id"], -1], ["literal", state.liftedIds]]
                    : id === RING_LAYER_ID
                        ? ["==", ["to-number", ["id"], -1], state.selected ?? -1]
                        : null;
                map.setFilter(id, base ? ["all", base, filter] : filter);
            });

            state.walk = walk || null;
            updateWalkRoutes();

            // Names: a selected walk shows only its stops' names,
            // at any zoom
            if (map.getLayer(LABEL_LAYER_ID)) {
                const stopIds = state.assets
                    .filter((a) => walk && a.walks.includes(walk))
                    .map((a) => a.id);
                // Faded dots must not push out the stops' names
                map.setLayoutProperty(LAYER_ID, "icon-ignore-placement", Boolean(walk));
                map.setLayerZoomRange(LABEL_LAYER_ID, walk ? 0 : LABELS.minZoom, 24);
                const onStops = ["all", filter,
                    ["in", ["to-number", ["id"], -1], ["literal", stopIds]]];
                map.setFilter(LABEL_LAYER_ID, walk ? onStops : filter);
                map.setFilter(STOP_SPACE_LAYER_ID, onStops);
            }

            const matches = [];

            state.assets.forEach((asset) => {
                const onWalk = !walk || asset.walks.includes(walk);
                map.setFeatureState(
                    { source: SOURCE_ID, id: asset.id },
                    { dim: !onWalk }
                );
                if (onWalk && categories.includes(asset.category)) {
                    matches.push(asset.id);
                }
            });

            return matches;
        };

        // Updates which points are drawn larger on the focus layer.
        function updateLifted() {

            const ids = [...new Set(
                [state.hovered, state.highlighted, state.selected]
                    .filter((id) => id !== null && id !== undefined)
            )];

            const added = ids.some((id) => !state.liftedIds.includes(id));

            state.liftedIds.forEach((id) => {
                if (!ids.includes(id)) {
                    map.setFeatureState({ source: SOURCE_ID, id }, { lifted: false });
                }
            });
            ids.forEach((id) => {
                map.setFeatureState({ source: SOURCE_ID, id }, { lifted: true });
            });

            state.liftedIds = ids;

            if (map.getLayer(FOCUS_LAYER_ID)) {
                map.setFilter(FOCUS_LAYER_ID, ["all",
                    ["in", ["to-number", ["id"], -1], ["literal", ids]],
                    categoryFilterExpression()
                ]);
                if (added) {
                    animateGrow();
                }
            }
        }

        // Quick grow animation on the focus layer
        function animateGrow() {

            if (state.animation) {
                cancelAnimationFrame(state.animation);
                state.animation = null;
            }

            if (reducedMotion.matches) {
                map.setLayoutProperty(FOCUS_LAYER_ID, "icon-size", SYMBOL.hoverScale);
                return;
            }

            const start = performance.now();

            function step(now) {
                const t = Math.min(Math.max((now - start) / SYMBOL.hoverDuration, 0), 1);
                const eased = 1 - Math.pow(1 - t, 3);
                map.setLayoutProperty(FOCUS_LAYER_ID, "icon-size",
                    1 + (SYMBOL.hoverScale - 1) * eased);
                state.animation = t < 1 ? requestAnimationFrame(step) : null;
            }

            map.setLayoutProperty(FOCUS_LAYER_ID, "icon-size", 1);
            state.animation = requestAnimationFrame(step);
        }

        // Highlight from the list (hover / keyboard focus)
        camMap.setHighlight = function (id) {
            if (state.highlighted === id) {
                return;
            }
            state.highlighted = id;
            updateLifted();
        };

        // Selected point (its card is open)
        camMap.select = function (id) {
            state.selected = id;
            if (map.getLayer(RING_LAYER_ID)) {
                map.setFilter(RING_LAYER_ID, ["all",
                    ["==", ["to-number", ["id"], -1], id ?? -1],
                    categoryFilterExpression()
                ]);
            }
            updateLifted();
        };

        function cameraOptions() {
            return { duration: reducedMotion.matches ? 0 : 700 };
        }

        // Fits the view to a set of point ids (all if empty).
        camMap.fitToIds = function (ids, options) {

            let list = ids && ids.length
                ? ids.map((id) => state.byId.get(id)).filter(Boolean)
                : state.assets;

            // Overview: leave far-away places out of the framing
            if (!(options && options.walk)) {
                const near = list.filter((a) => !OVERVIEW_SKIP_IDS.includes(a.id));
                list = near.length ? near : list;
            }

            const bounds = new maplibregl.LngLatBounds();
            list.forEach((a) => a.coordinates && bounds.extend(a.coordinates));

            // Include the walk's route line, if there is one
            const walk = options && options.walk;
            if (walk && state.routeCoords[walk]) {
                state.routeCoords[walk].forEach((c) => bounds.extend(c));
            }

            if (bounds.isEmpty()) {
                return;
            }

            const padding = safePadding(camMap.getViewPadding());

            map.fitBounds(bounds, {
                padding: padding,
                maxZoom: FIT_MAX_ZOOM,
                ...cameraOptions(),
                ...(options && options.instant ? { duration: 0 } : {})
            });
        };

        // Moves to one point, keeping it clear of the panel.
        camMap.flyTo = function (id) {

            const asset = state.byId.get(id);
            if (!asset || !asset.coordinates) {
                return;
            }

            const p = safePadding(camMap.getViewPadding());

            map.easeTo({
                center: asset.coordinates,
                zoom: Math.max(map.getZoom(), 16),
                offset: [(p.left - p.right) / 2, (p.top - p.bottom) / 2],
                ...cameraOptions()
            });
        };

        // Never let padding eat the whole map (small embeds).
        function safePadding(padding) {
            const canvas = map.getCanvas();
            const w = canvas.clientWidth;
            const h = canvas.clientHeight;
            const p = { ...padding };
            if (p.top + p.bottom > h * 0.8) {
                const scale = (h * 0.8) / (p.top + p.bottom);
                p.top *= scale;
                p.bottom *= scale;
            }
            if (p.left + p.right > w * 0.8) {
                const scale = (w * 0.8) / (p.left + p.right);
                p.left *= scale;
                p.right *= scale;
            }
            return p;
        }


        // ----------------------------------------------------
        // MAP HOVER + CLICK
        // ----------------------------------------------------

        function setupPointerEvents(map) {

            map.on("mousemove", HIT_LAYER_ID, (e) => {
                const feature = e.features && e.features[0];
                const id = feature ? Number(feature.id ?? feature.properties[ID_FIELD]) : null;
                if (id !== state.hovered) {
                    state.hovered = id;
                    updateLifted();
                    emit("pointhover", id);
                }
            });

            map.on("mouseleave", HIT_LAYER_ID, () => {
                state.hovered = null;
                updateLifted();
                emit("pointhover", null);
            });

            map.on("click", (e) => {

                const points = map.queryRenderedFeatures(e.point, { layers: [HIT_LAYER_ID] });

                if (points.length) {
                    // Closest point to the click wins
                    const closest = points
                        .map((f) => ({
                            f,
                            d: map.project(f.geometry.coordinates).dist(e.point)
                        }))
                        .sort((a, b) => a.d - b.d)[0].f;
                    emit("pointclick", Number(closest.id ?? closest.properties[ID_FIELD]));
                    return;
                }

                // IBX stations, then walk routes, then the IBX line
                const pick = (layer) => map.getLayer(layer)
                    ? map.queryRenderedFeatures(e.point, { layers: [layer] })[0]
                    : null;

                const station = pick(IBX_STATIONS);
                if (station) {
                    emit("areaclick", {
                        kind: "IBX station",
                        title: station.properties.StationName,
                        properties: station.properties
                    });
                    return;
                }

                const route = pick(WALK_HIT);
                if (route && route.properties.walk) {
                    emit("walkclick", route.properties.walk);
                    return;
                }

                if (pick(IBX_HIT)) {
                    const ibx = (window.CAM_CONTENT && window.CAM_CONTENT.ibx) || {};
                    emit("areaclick", {
                        kind: "Transit",
                        title: ibx.name || "Interborough Express (IBX)",
                        properties: { Description: ibx.description || "" }
                    });
                    return;
                }

                const areaLayers = AREA_LAYERS.filter((id) => map.getLayer(id));
                const areas = areaLayers.length
                    ? map.queryRenderedFeatures(e.point, { layers: areaLayers })
                    : [];

                if (areas.length) {
                    const f = areas[0];
                    emit("areaclick", {
                        kind: f.layer.id === CORRIDOR_LAYER ? "Corridor" : "District",
                        properties: f.properties
                    });
                    return;
                }

                emit("mapclick", null);
            });
        }


        // ----------------------------------------------------
        // DISTRICTS + CORRIDORS (only if a file is set above)
        // ----------------------------------------------------

        const DISTRICT_FILL = "cam_districts_fill";
        const DISTRICT_LINE = "cam_districts_line";
        const DISTRICT_LABEL = "cam_districts_label";
        const CORRIDOR_LAYER = "cam_corridors";
        const AREA_LAYERS = [DISTRICT_FILL, CORRIDOR_LAYER];
        const ALL_AREA_LAYERS = [DISTRICT_FILL, DISTRICT_LINE, DISTRICT_LABEL, CORRIDOR_LAYER];

        camMap.areas = { available: false, districts: false, corridors: false };

        function loadAreas(map) {

            const visibility = AREAS.visibleOnLoad ? "visible" : "none";
            const below = RING_LAYER_ID;   // all area layers sit under the points
            const jobs = [];

            if (AREAS.districtsFile) {
                jobs.push(fetch(AREAS.districtsFile)
                    .then((r) => { if (!r.ok) { throw new Error(r.status); } return r.json(); })
                    .then((data) => {
                        map.addSource("cam_districts", { type: "geojson", data });
                        map.addLayer({
                            id: DISTRICT_FILL, type: "fill", source: "cam_districts",
                            layout: { visibility },
                            paint: { "fill-color": AREAS.color, "fill-opacity": AREAS.districtFillOpacity }
                        }, below);
                        map.addLayer({
                            id: DISTRICT_LINE, type: "line", source: "cam_districts",
                            layout: { visibility },
                            paint: {
                                "line-color": AREAS.color,
                                "line-width": 1.5,
                                "line-dasharray": [3, 2]
                            }
                        }, below);
                        map.addLayer({
                            id: DISTRICT_LABEL, type: "symbol", source: "cam_districts",
                            layout: {
                                visibility,
                                "text-field": ["upcase", ["to-string", ["get", "Name"]]],
                                "text-font": ["Noto Sans Regular"],
                                "text-size": 11,
                                "text-letter-spacing": 0.12,
                                "text-max-width": 8
                            },
                            paint: {
                                "text-color": AREAS.color,
                                "text-halo-color": "rgba(255, 255, 255, 0.9)",
                                "text-halo-width": 1.5
                            }
                        }, below);
                        camMap.areas.districts = true;
                    })
                    .catch((error) => console.warn("Districts file not loaded:", error)));
            }

            if (AREAS.corridorsFile) {
                jobs.push(fetch(AREAS.corridorsFile)
                    .then((r) => { if (!r.ok) { throw new Error(r.status); } return r.json(); })
                    .then((data) => {
                        map.addSource("cam_corridors", { type: "geojson", data });
                        map.addLayer({
                            id: CORRIDOR_LAYER, type: "line", source: "cam_corridors",
                            layout: { visibility, "line-cap": "round", "line-join": "round" },
                            paint: {
                                "line-color": AREAS.color,
                                "line-width": AREAS.corridorWidth,
                                "line-opacity": AREAS.corridorOpacity
                            }
                        }, below);
                        camMap.areas.corridors = true;
                    })
                    .catch((error) => console.warn("Corridors file not loaded:", error)));
            }

            camMap.areasReady = Promise.all(jobs).then(() => {
                camMap.areas.available = camMap.areas.districts || camMap.areas.corridors;

                AREA_LAYERS.forEach((id) => {
                    if (!map.getLayer(id)) {
                        return;
                    }
                    map.on("mouseenter", id, () => { map.getCanvas().style.cursor = "pointer"; });
                    map.on("mouseleave", id, () => { map.getCanvas().style.cursor = ""; });
                });

                return camMap.areas;
            });
        }

        // ----------------------------------------------------
        // WALK ROUTES + IBX
        // ----------------------------------------------------

        const WALK_CASING = "cam_walk_casing";
        const WALK_LINE = "cam_walk_line";
        const WALK_HIT = "cam_walk_hit";
        const IBX_CASING = "cam_ibx_casing";
        const IBX_LINE = "cam_ibx_line";
        const IBX_HIT = "cam_ibx_hit";
        const IBX_STATIONS = "cam_ibx_stations";
        const IBX_LABELS = "cam_ibx_labels";
        const IBX_ROUTE_LABEL = "cam_ibx_route_label";
        const IBX_TERMINUS_LABEL = "cam_ibx_terminus_label";

        const ROUTE_GROUPS = {
            walks: [WALK_CASING, WALK_LINE, WALK_HIT],
            ibx: [IBX_CASING, IBX_LINE, IBX_HIT, IBX_STATIONS, IBX_LABELS, IBX_ROUTE_LABEL, IBX_TERMINUS_LABEL]
        };

        camMap.routes = { walks: false, ibx: false };

        function getJSON(url) {
            return fetch(url).then((r) => {
                if (!r.ok) {
                    throw new Error(`${url}: ${r.status}`);
                }
                return r.json();
            });
        }

        function collectCoords(geometry, out) {
            const walk = (c) => (typeof c[0] === "number" ? out.push(c) : c.forEach(walk));
            if (geometry && geometry.coordinates) {
                walk(geometry.coordinates);
            }
            return out;
        }

        function loadRoutes(map) {

            const walkJobs = Object.entries(ROUTES.walkFiles).map(([number, url]) =>
                getJSON(url)
                    .then((data) => ({ letter: walkLetter(number), data }))
                    .catch((error) => {
                        console.warn("Walk route not loaded:", error);
                        return null;
                    }));

            const ibxJobs = [
                ROUTES.ibxFile ? getJSON(ROUTES.ibxFile).catch((e) => { console.warn("IBX line not loaded:", e); return null; }) : null,
                ROUTES.ibxStationsFile ? getJSON(ROUTES.ibxStationsFile).catch((e) => { console.warn("IBX stations not loaded:", e); return null; }) : null
            ];

            camMap.routesReady = Promise.all([Promise.all(walkJobs), Promise.all(ibxJobs)])
                .then(([walks, [ibxLine, ibxStations]]) => {

                    const ibxText = (window.CAM_CONTENT && window.CAM_CONTENT.ibx) || {};

                    // Layers are added bottom to top, all under the points
                    const below = RING_LAYER_ID;

                    // ---- IBX line
                    if (ibxLine) {
                        map.addSource("cam_ibx", { type: "geojson", data: ibxLine });
                        if (ROUTES.ibxCasing) {
                            map.addLayer({
                                id: IBX_CASING, type: "line", source: "cam_ibx",
                                layout: { "line-cap": "round", "line-join": "round" },
                                paint: { "line-color": ROUTES.ibxCasing, "line-width": ROUTES.ibxWidth + 3 }
                            }, below);
                        }
                        map.addLayer({
                            id: IBX_LINE, type: "line", source: "cam_ibx",
                            layout: { "line-cap": "round", "line-join": "round" },
                            paint: { "line-color": ROUTES.ibxColor, "line-width": ROUTES.ibxWidth }
                        }, below);
                        map.addLayer({
                            id: IBX_HIT, type: "line", source: "cam_ibx",
                            paint: { "line-color": "rgba(0, 0, 0, 0)", "line-width": 16 }
                        }, below);
                        camMap.routes.ibx = true;
                    }

                    // ---- Walk routes (one source, "walk" = letter)
                    const features = [];
                    walks.filter(Boolean).forEach(({ letter, data }) => {
                        const coords = [];
                        (data.features || []).forEach((f) => {
                            features.push({
                                type: "Feature",
                                geometry: f.geometry,
                                properties: { walk: letter }
                            });
                            collectCoords(f.geometry, coords);
                        });
                        state.routeCoords[letter] = coords;
                    });

                    if (features.length) {
                        map.addSource("cam_walks", {
                            type: "geojson",
                            data: { type: "FeatureCollection", features }
                        });
                        map.addLayer({
                            id: WALK_CASING, type: "line", source: "cam_walks",
                            layout: { "line-cap": "round", "line-join": "round" },
                            paint: { "line-color": ROUTES.walkCasing, "line-width": ROUTES.walkWidth + 3 }
                        }, below);
                        map.addLayer({
                            id: WALK_LINE, type: "line", source: "cam_walks",
                            layout: { "line-cap": "round", "line-join": "round" },
                            paint: { "line-color": ROUTES.walkColor, "line-width": ROUTES.walkWidth }
                        }, below);
                        map.addLayer({
                            id: WALK_HIT, type: "line", source: "cam_walks",
                            paint: { "line-color": "rgba(0, 0, 0, 0)", "line-width": 14 }
                        }, below);
                        camMap.routes.walks = true;
                    }

                    // ---- IBX stations (above routes, under points)
                    if (ibxStations) {
                        map.addSource("cam_ibx_stations", { type: "geojson", data: ibxStations });
                        map.addLayer({
                            id: IBX_STATIONS, type: "circle", source: "cam_ibx_stations",
                            paint: {
                                "circle-radius": ROUTES.ibxStationRadius,
                                "circle-color": ROUTES.ibxColor,
                                "circle-stroke-color": ROUTES.ibxStationStrokeColor,
                                "circle-stroke-width": ROUTES.ibxStationStroke
                            }
                        }, below);
                        map.addLayer({
                            id: IBX_LABELS, type: "symbol", source: "cam_ibx_stations",
                            minzoom: ROUTES.ibxStationLabelsMinZoom,
                            filter: ["!=", ["get", "StationName"], ibxText.terminusStation || ""],
                            layout: {
                                "text-field": ["to-string", ["get", "StationName"]],
                                "text-font": ["Noto Sans Regular"],
                                "text-size": 11,
                                "text-anchor": "left",
                                "text-offset": [0.9, 0],
                                "text-optional": true
                            },
                            paint: {
                                "text-color": "#2E2B29",
                                "text-halo-color": "rgba(255, 255, 255, 0.95)",
                                "text-halo-width": 1.5
                            }
                        }, below);
                    }

                    // ---- IBX names: along the line, and at the terminus
                    const ibxLabelPaint = {
                        "text-color": ROUTES.ibxLabelColor,
                        "text-halo-color": "#ffffff",
                        "text-halo-width": 2
                    };
                    if (ibxLine && ibxText.routeLabel) {
                        map.addLayer({
                            id: IBX_ROUTE_LABEL, type: "symbol", source: "cam_ibx",
                            minzoom: ROUTES.ibxLabelsMinZoom,
                            layout: {
                                "symbol-placement": "line",
                                "symbol-spacing": 300,
                                "text-field": ibxText.routeLabel,
                                "text-font": LABELS.font,
                                "text-size": ROUTES.ibxLabelSize,
                                "text-offset": [0, 1.1],     // beside the line, not on it
                                "text-max-angle": 30
                            },
                            paint: ibxLabelPaint
                        }, below);
                    }
                    if (ibxStations && ibxText.terminusLabel) {
                        map.addLayer({
                            id: IBX_TERMINUS_LABEL, type: "symbol", source: "cam_ibx_stations",
                            minzoom: ROUTES.ibxLabelsMinZoom,
                            filter: ["==", ["get", "StationName"], ibxText.terminusStation],
                            layout: {
                                "text-field": ibxText.terminusLabel,
                                "text-font": LABELS.font,
                                "text-size": ROUTES.ibxLabelSize,
                                "text-line-height": 1.15,
                                "text-max-width": 20,
                                // Left of the station; shifts up or down
                                // when a place's dot is in the way
                                "text-variable-anchor-offset": [
                                    "right", [-0.9, 0],
                                    "top-right", [-0.5, 1.5],
                                    "top-right", [-0.5, 2],
                                    "bottom-right", [-0.5, -2]
                                ],
                                "text-justify": "auto"
                            },
                            paint: ibxLabelPaint
                        }, below);
                    }

                    [WALK_HIT, IBX_HIT, IBX_STATIONS].forEach((id) => {
                        if (!map.getLayer(id)) {
                            return;
                        }
                        map.on("mouseenter", id, () => { map.getCanvas().style.cursor = "pointer"; });
                        map.on("mouseleave", id, () => { map.getCanvas().style.cursor = ""; });
                    });

                    updateWalkRoutes();
                    return camMap.routes;
                });
        }

        // All routes faint when no walk is selected; otherwise only
        // the selected walk's route, bold with a white edge.
        function updateWalkRoutes() {

            if (!map.getLayer(WALK_LINE)) {
                return;
            }

            const walk = state.walk;
            const only = walk ? ["==", ["get", "walk"], walk] : null;

            [WALK_CASING, WALK_LINE, WALK_HIT].forEach((id) => {
                map.setFilter(id, only);
            });

            map.setLayoutProperty(WALK_CASING, "visibility",
                walk && state.walkRoutesOn !== false ? "visible" : "none");

            map.setPaintProperty(WALK_LINE, "line-color", walk ? ROUTES.walkColor : ROUTES.walkAllColor);
            map.setPaintProperty(WALK_LINE, "line-width", walk ? ROUTES.walkWidth : ROUTES.walkAllWidth);
            map.setPaintProperty(WALK_LINE, "line-opacity", walk ? 1 : ROUTES.walkAllOpacity);
        }

        // group: "walks" or "ibx"
        camMap.setRoutesVisible = function (group, visible) {
            if (group === "walks") {
                state.walkRoutesOn = visible;
            }
            (ROUTE_GROUPS[group] || []).forEach((id) => {
                if (map.getLayer(id)) {
                    map.setLayoutProperty(id, "visibility", visible ? "visible" : "none");
                }
            });
            if (group === "walks") {
                updateWalkRoutes();
            }
        };

        camMap.routeStyle = ROUTES;

        camMap.setAreasVisible = function (visible) {
            ALL_AREA_LAYERS.forEach((id) => {
                if (map.getLayer(id)) {
                    map.setLayoutProperty(id, "visibility", visible ? "visible" : "none");
                }
            });
        };
    });

})();
