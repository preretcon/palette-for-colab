"""Exercise the plotting helper and example notebook locally on a CPU."""
from pathlib import Path
import contextlib, io, json, os, subprocess
os.environ['MPLBACKEND']='Agg'
import matplotlib.pyplot as plt
root=Path(__file__).resolve().parents[1]
js='\n'.join((root/'extension'/f).read_text(encoding='utf-8') for f in ('palette.js','catalog.js'))
js+="\nconsole.log(JSON.stringify(catalog.map(t=>[t.colors.bg,Palette.python(t.colors)])))"
samples=json.loads(subprocess.check_output(['node','-'],input=js,text=True))
assert len(samples)==56
for bg,code in samples:
    with plt.rc_context():
        exec(compile(code,'<matplotlib settings>','exec'),{})
        assert plt.rcParams['axes.facecolor']==bg
        fig,ax=plt.subplots(figsize=(1,1))
        ax.plot([0,1],[1,0])
        fig.canvas.draw()
        plt.close(fig)
print('Rendered 56 Matplotlib plots')
notebook=json.loads((root/'tests/Palette-Check.ipynb').read_text(encoding='utf-8'))
env={}
with contextlib.redirect_stdout(io.StringIO()):
    for cell in notebook['cells']:
        if cell['cell_type']=='code':
            exec(compile(''.join(cell['source']),cell['id'],'exec'),env)
assert len(env['scores'])==60 and len(env['values'])==100
print('Example notebook ran through all cells with',env['progress_type'])
