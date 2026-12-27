# How the heart surfaces are prepared

The browser uses prepared meshes from [models](../models). For changes to the interface or translations, run the usual [viewer build](../README.md) and skip geometry preparation.

## Rebuild from the CT archive

Use a separate working copy. These steps replace derived files. Use Python 3.12 in a virtual environment and run the commands from the repository root. The first conversion downloads [case 18](https://doi.org/10.5281/zenodo.4590294) if needed and checks its published checksum. It writes intermediate arrays to `raw/`.

```sh
npm ci
python -m pip install -r preparation/requirements.txt
npm run guide
python preparation/convert.py
python preparation/extended.py
python preparation/skin.py
python preparation/fuse.py tubes walls backing exterior four short
python preparation/coronary.py
npx playwright install chromium
npm run verify
```

Forma creates the [annulus guide](../models/annulus.forma) for the valve rings. The surface pipeline uses CT landmarks and tetrahedra, then builds connected exterior and sectional meshes. It projects the illustrative coronary paths onto a closed backing. Hiding the larger vessels leaves that surface intact.

## Inspect changes

Compare the same phase and orientation before and after the edit. The [vessel junctions](junctions.png), [four-chamber inlet](inlet.png) and [posterior coronary view](back.png) expose gaps that the front view can hide. Rotate the model at 125 and 460 ms and watch the junctions while the chambers move.

The [surface test](../tests/shells.mjs) checks the orientation of shared edges and triangle areas at 13 points in the cycle. The [pairwise geometry test](../tests/geometry.mjs) examines specific aortic and pulmonary surfaces. Neither test establishes fluid flow or clinical accuracy.

[Sources and reconstruction limits](CREDITS.md) · [Recorded checks in Persian](VERIFICATION.md)
