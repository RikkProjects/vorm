# The pictures of the bar and the equipment

The bar, the plates and the equipment are small 3D models, written in Python and rendered with Blender. You only need this folder to change them.

```
pip install bpy pillow numpy scipy          # Blender as a Python package, about 430 MB, Python 3.13
python gear.py -d rack bike                 # quick drafts in work/gear
python gear.py && python finish.py          # every piece of equipment, about 15 minutes, into img/gear
python plates.py && python bars.py && python faces.py && python pack.py     # the bar, about 10 minutes, into img and js/bar-parts.js
```

- `kit.py`: materials, shapes, light and camera. `gear.py`: one function for each piece of equipment.
- The bar is not one picture. `plates.py` renders every plate in plain white, once for the light and once for the shine, and `js/bar.js` colours the plates and puts them on the bar. That way any set of plates in any colour works. `barcam.py` holds the camera that both sides share.
