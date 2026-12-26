# Heartbeat | ضربان قلب

**Pac-Man** · [راهنمای فارسی](README.fa.md) · [Verification](docs/VERIFICATION.md) · [Data and licenses](docs/CREDITS.md)

Open `outputs/Heartbeat.html` in a browser with WebGL 2. The viewer runs offline. Drag to rotate and scroll over a structure to enlarge it. Pinch or use the zoom buttons on touch screens. Click a label to isolate a structure. The curved arrow resets the camera and returns from a centered close-up.

![Heart exterior with Persian labels, synchronized ECG and an explanation of ejection](docs/desktop.png)

## Explore one beat

- Choose **Vessels** and switch between [arteries](docs/arteries.png), [veins](docs/veins.png) and [coronary branches](docs/coronary.png). The vein view opens from behind. R and L follow the subject.
- Open **Structures** and search for “aortic valve”. Drag the ECG cursor from 205 to 330 ms to see the valve open in this example. The pressure and electrical traces share the time cursor.
- Select the canvas and use the arrow keys to rotate, Shift and arrows to pan, + or − to zoom, Home to reset and Space to play or pause.

[Vessel junctions](docs/junctions.png) · [Chamber inlet](docs/inlet.png) · [Posterior surface in the coronary view](docs/back.png)

The static file `outputs/Heartbeat.glb` uses metres. Its four groups separate chambers and inlets, arteries, veins and illustrative coronary branches. The interactive sections, moving valves and timing controls are part of the HTML viewer.

## Build from source

Use Node.js 22.12 or later. A source checkout includes the prepared meshes. A release archive also contains the ready-to-open outputs.

```sh
npm ci
npm run build
npm run model
npm run geometry
npx playwright install chromium
npm test
```

The build produces `dist/index.html` and an identical `outputs/Heartbeat.html`. Set `CHROMIUM_PATH` to use an existing Chromium executable for tests.

### Optional geometry preparation

`npm run guide` regenerates the Forma annulus used for the four valve guides. To regenerate the surfaces, use a separate working copy with Node dependencies installed and Python 3.12. The conversion downloads the original archive if absent, checks its checksum and creates the CT caches in `raw/`. The scripts replace the derived assets.

```sh
python -m pip install -r preparation/requirements.txt
python preparation/convert.py
python preparation/extended.py
python preparation/skin.py
python preparation/fuse.py tubes walls backing exterior four short
python preparation/coronary.py
npm run build
npm run geometry
npm run model
npm test
```

The exterior uses a single connected surface with shared vertices at vessel junctions. The two section meshes include their cut faces. The four-chamber view shows a short recessed inlet. The coronary view uses a closed backing so hiding the large vessels leaves the wall intact. The GLB preserves the exterior shading across its selectable parts.

Chamber surfaces come from Rodero et al., CT case 18. The vessel courses, valve leaflets, electrical paths, flow arrows and motion are educational approximations. The viewer has no clinical validation.
