# Atomic Lab

A set of self-contained, offline interactive 3D simulations built with plain HTML, CSS, JavaScript and Canvas. No frameworks, no build step, no network requests.

Open `index.html` or `bohr-periodic-table.html` in a browser to start.

## Modes

- **Periodic table** (`bohr-periodic-table.html`) — all 118 elements, each with a live 3D Bohr model. Click an element, drag to orbit, scroll to zoom, and use the free camera (WASD, Q/E, Shift, R, F).
- **Black hole** (`black-hole-3d.html`) — Schwarzschild light bending around a pitch-black horizon, a warped 3D gravity grid, and a free camera.
- **Particle accelerator** (`particle-accelerator.html`) — two counter-rotating beams inside a vacuum tube in a tiled chamber, with beam energy, bunch count and particles-per-bunch controls, plus a free camera.
- **Molecule / alloy builder** (`molecule-builder.html`) — add any of the 118 elements, choose an arrangement (linear, bent, trigonal, tetrahedral, ring, cluster), drag atoms to reposition them, and see automatic bonds, formula and molecule/alloy classification. Free camera included.
- **Neurochemistry** (`neurochemistry.html`) — pick a known chemical or build any molecule from atoms. A local descriptor model (molecular features → detectors → organ scores) estimates effects in the browser and explains the mechanism: target cells, molecular interaction, tissue damage, likely route and onset. The chosen arrangement significantly changes the prediction. A 3D ball-and-stick view replaces the body model.

## Controls

- Drag to orbit or look around.
- Scroll to zoom (or move forward in free camera).
- Free camera: `W` `A` `S` `D` move, `Q` / `E` down/up, `Shift` boost, `R` reset, `F` toggle.
- On touch devices, on-screen direction pads appear in free camera mode.

## Offline rendering script

`bohr-model-3d.js` renders the 90 natural elements as PNG Bohr models using only Node.js built-ins:

```bash
node bohr-model-3d.js
node bohr-model-3d.js --only 26
node bohr-model-3d.js --range 1 20
```

Output goes to `bohr-models-3d/` (included here).

## Structure

```
index.html
bohr-periodic-table.html
black-hole-3d.html
particle-accelerator.html
molecule-builder.html
neurochemistry.html
bohr-model-3d.js
bohr-models-3d/       90 generated PNG renders
```

## Notes

- The Bohr model is a schematic teaching model, not a quantum-mechanical description.
- The neurochemistry predictor is a local descriptor model (not a language model); it uses element properties, bonds and arrangement, and runs entirely offline.
- Neurochemistry effects are an educational approximation, not medical advice.
- Everything runs locally; there are no external assets or API calls.
