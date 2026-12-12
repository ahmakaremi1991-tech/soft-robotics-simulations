"""Build the self-contained page: python build.py  (needs lib/three.min.js and lib/OrbitControls.js)
Writes 'Soft_Robotics_Simulations V2.html' and the same page as index.html (GitHub Pages entry)."""
import pathlib
here = pathlib.Path(__file__).parent
t = (here / 'src/template.html').read_text(encoding='utf8')
for key, f in [('THREE', 'lib/three.min.js'), ('ORBIT', 'lib/OrbitControls.js'), ('APP', 'src/app.js')]:
    t = t.replace('<script>/*%s*/</script>' % key, '<script>\n' + (here / f).read_text(encoding='utf8') + '\n</script>')
for name in ('Soft_Robotics_Simulations V2.html', 'index.html'):
    out = here / name
    out.write_text(t, encoding='utf8')
    print(out, round(out.stat().st_size / 1024), 'KB')
