"""Convert one headless-Chrome PNG capture to a JPEG that fits the gate.

Usage: shots-to-jpg.py <input.png> <output.jpg> <quality>
Prints "<width> <height> <bytes>" on success.
"""
import sys

from PIL import Image

args = sys.argv[1:]
src, dst, quality = args[0], args[1], int(args[2])
img = Image.open(src).convert('RGB')
img.save(dst, 'JPEG', quality=quality, optimize=True)
import os
print(img.width, img.height, os.path.getsize(dst))
