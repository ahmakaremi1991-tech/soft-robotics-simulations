# Soft Robotics – interactive simulation suite

Open **Soft_Robotics_Simulations V2.html** in any modern browser (works offline; three.js r147 is embedded).
The previous one-page version is kept as `Soft_Robotics_Simulations V1.html` (its sources: `src/template_v1.html`, `src/app_v1.js`).

Four tabs:
1. Introduction & study – introduction, topics table, methodology, references.
2. PneuNet finger – bending vs pressure, stiffness, chambers, chamber height, strain-limiting layer.
3. Soft food gripper – delta robot over a conveyor (as in video 2): belt speed, sync / conveyor tracking, auto feed, "Object on belt", tray + reject bin, top-view inset, 2/3/4 fingers, rigid-gripper comparison.
4. Jamming gripper – press → vacuum → lift → vent, incl. the mug of video 3; holding force vs vacuum, press depth and object shape.

In each simulation tab the 3D view fills the screen; Controls (right drawer), Notes (ⓘ) and the Event log can be opened or hidden.

## Edit and rebuild
- Page text and layout: `src/template.html`
- Simulation code: `src/app.js`
- Rebuild the single file: `python build.py` (inlines `lib/three.min.js`, `lib/OrbitControls.js` and `src/app.js`).

## Online
Live page (GitHub Pages): https://ahmakaremi1991-tech.github.io/soft-robotics-simulations/

## Credits
Study by Amirhossein Mokkarighomi – Biomechatronics 2026–2027, Technical University of Cluj-Napoca (coordinator Prof. Dr. Ing. Silviu Dan Mândru).
three.js r147 (MIT licence) is embedded in the page. Videos referenced on the page belong to their owners and are linked, not included.
