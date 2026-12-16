# Soft Robotics – interactive simulation suite

Open **Soft_Robotics_Simulations V3.html** in any modern browser (works offline; three.js r147 is embedded).
V3 = V2 + buttons to the narrated videos. Earlier versions are kept: `Soft_Robotics_Simulations V2.html` and `Soft_Robotics_Simulations V1.html` (V1 sources: `src/template_v1.html`, `src/app_v1.js`).

## Videos (folder `video/`)
- **Full explainer (10 min):** [Soft_Robotics_Full_Video.mp4](https://ahmakaremi1991-tech.github.io/soft-robotics-simulations/video/Soft_Robotics_Full_Video.mp4) – what soft robotics is, how it works, 5 real solutions with 3D simulations (soft gripper, jamming gripper, rehab glove, STIFF-FLOP, HASEL, vine robot), pros/cons, and my 10-chamber finger design.
- **2-minute summary:** [Soft_Robotics_2min_Summary.mp4](https://ahmakaremi1991-tech.github.io/soft-robotics-simulations/video/Soft_Robotics_2min_Summary.mp4)
- Subtitles (`.srt`) and the cover image are in the same folder. Narration: synthetic voice; animations and 3D simulations by the author.

Four tabs:
1. Introduction & study – introduction, topics table, methodology, references.
2. PneuNet finger – bending vs pressure, stiffness, chambers, chamber height, strain-limiting layer.
3. Soft food gripper – delta robot over a conveyor (as in video 2): belt speed, sync / conveyor tracking, auto feed, "Object on belt", tray + reject bin, top-view inset, 2/3/4 fingers, rigid-gripper comparison.
4. Jamming gripper – press → vacuum → lift → vent, incl. the mug of video 3; holding force vs vacuum, press depth and object shape.

In each simulation tab the 3D view fills the screen; Controls (right drawer), Notes (ⓘ) and the Event log can be opened or hidden.

## Edit and rebuild
- Page text and layout: `src/template.html`
- Simulation code: `src/app.js`
- Rebuild the single file (writes V3 + index.html): `python build.py` (inlines `lib/three.min.js`, `lib/OrbitControls.js` and `src/app.js`).

## Online
Live page (GitHub Pages): https://ahmakaremi1991-tech.github.io/soft-robotics-simulations/

## Credits
Study by Amirhossein Mokkarighomi – Biomechatronics 2026–2027, Technical University of Cluj-Napoca (coordinator Prof. Dr. Ing. Silviu Dan Mândru).
three.js r147 (MIT licence) is embedded in the page. Videos referenced on the page belong to their owners and are linked, not included.
