# Heartbeat sources and credits

Pac-Man created this edition of the interactive viewer.

## CT data

Cristobal Rodero, Marina Strocchi, Maciej Marciniak, Stefano Longobardi, John Whitaker, Mark D. O’Neill, Karli Gillette, Christoph Augustin, Gernot Plank, Edward J. Vigmond, Pablo Lamata and Steven A. Niederer. *Virtual cohort of adult healthy four-chamber heart meshes from CT images* (2021). [Zenodo](https://doi.org/10.5281/zenodo.4590294) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

The source archive for case 18 is `18.tar.gz`. Its published MD5 is `004856c5ebb3f150a87147370b348d6c`. The project redistributes derived surfaces after reorientation, extraction, simplification, volumetric resampling, smoothing, vessel reconstruction and sectioning. The raw archive is omitted.

## Illustrations and references

- The aorta and pulmonary trunk follow reconstructed paths anchored to CT landmarks. The six extended veins use CT inlet frames. Coronary branches are drawn along the anterior surface. They were not segmented from this scan.
- Valve guides use the Forma construction in `models/annulus.forma`. Leaflets, chordae, motion, arrows, traces and electrical pathways are illustrative.
- References include [anatomical terminology](https://fipat.library.dal.ca/wp-content/uploads/2021/08/FIPAT-TA2-Part-4.pdf), [blood flow through the heart](https://www.nhlbi.nih.gov/health/heart/blood-flow), [pulmonary anatomy](https://www.ncbi.nlm.nih.gov/books/NBK534812/) and [coronary anatomy](https://pmc.ncbi.nlm.nih.gov/articles/PMC11242126/).

## Software and type

The standalone viewer embeds the [Three.js MIT notice](../licenses/Three-MIT.txt) and [Vazirmatn SIL Open Font License](../licenses/Vazirmatn-OFL.txt). The CT data license applies to the source data and derivatives. It does not assign a license to the application code.
