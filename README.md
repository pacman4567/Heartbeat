# Heartbeat | ضربان قلب

**An offline 3D heart explorer in Persian and English, by Pac-Man.** Rotate the heart, isolate a vessel or move through one beat while the valves, ECG and pressure charts follow the same time cursor.

[راهنمای فارسی](README.fa.md) · [Watch one beat](docs/heartbeat.mp4) · [Contribute](CONTRIBUTING.md) · [Sources and credits](docs/CREDITS.md)

![Heartbeat at 330 ms with the aorta selected, the outflow valves open and the ECG cursor in the ejection phase](docs/desktop-en.png)

## Run it

**Already have the offline bundle?** Extract it and open `Heartbeat.html` in a WebGL 2 browser. Select **EN** for English. The HTML includes the viewer, meshes, fonts and a static fallback. You can move it to another computer without bringing a server or installing Node.js.

**Starting from a clone or GitHub’s source ZIP?** Use Node.js 24 and npm. From the repository root, run

```sh
npm ci
npm run build
```

Open `outputs/Heartbeat.html`. The same page is available at `dist/index.html` for static hosting. The repository includes prepared surfaces, so the usual build needs no Python or CT download.

## Follow one beat

1. Open **Structures** and search for **aortic valve**.
2. Drag the ECG cursor to **205 ms**. Both groups of valves are closed in this teaching cycle.
3. Move to **330 ms**. Watch the valve open and compare the ventricular and aortic pressure curves under **Charts**.
4. Choose **Vessels** to trace the arteries, veins or coronary branches. The veins open in a posterior view. Right and left refer to the subject.

| [Arteries](docs/arteries.png) | [Veins](docs/veins.png) | [Coronary branches](docs/coronary.png) |
| --- | --- | --- |
| ![Pulmonary branches crossing the aortic arch](docs/arteries.png) | ![Six venous vessels seen from behind](docs/veins.png) | ![Coronary branches against the muted heart surface](docs/coronary.png) |

Drag to rotate, scroll or pinch to zoom, and select a label to focus. With the canvas focused, use the arrow keys to rotate, Shift and arrows to pan, + or − to zoom, Home to reset and Space to play or pause.

## Download or build the model

On GitHub, open a successful **Heartbeat checks** run under **Actions** and download **Heartbeat-offline** from its artifacts. The source ZIP contains the project files. Use `npm run bundle` to create the offline folder locally.

| File | Contents |
| --- | --- |
| `release/Heartbeat.html` | Interactive viewer with six views, bilingual labels and synchronized charts |
| `release/Heartbeat.glb` | Static exterior in metres, grouped into chambers, arteries, veins and coronary branches |
| `release/SHA256SUMS` | Checksums for the viewer, model, instructions and notices |

## What the model shows

The chamber surfaces derive from [Rodero et al., CT case 18](https://doi.org/10.5281/zenodo.4590294). Reconstructed vessel courses, coronary branches, valve leaflets, motion and electrical traces are teaching approximations. The viewer has no clinical validation.

[Data and software notices](docs/CREDITS.md) · [Geometry preparation](docs/GEOMETRY.md) · [Test evidence in Persian](docs/VERIFICATION.md) · [GitHub workflow](CONTRIBUTING.md#github-actions)
