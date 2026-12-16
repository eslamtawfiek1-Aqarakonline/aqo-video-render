#!/usr/bin/env python3
"""Find 'back-and-forth' frames (a frame that jumps back to the previous-but-one picture = visible shake).
Usage: jitter_check.py video.mp4  -> prints the count and the seconds where it happens; exit 1 if any."""
import subprocess, sys
import numpy as np
p = sys.argv[1]
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-vf', 'scale=90:160,format=gray', '-f', 'rawvideo', '-'], capture_output=True).stdout
fr = np.frombuffer(raw, np.uint8).reshape(-1, 160, 90).astype(np.float32)
d1 = np.abs(fr[1:] - fr[:-1]).mean(axis=(1, 2)); d2 = np.abs(fr[2:] - fr[:-2]).mean(axis=(1, 2))
bad = [i + 2 for i in range(len(d2)) if d1[i + 1] > 0.5 and d2[i] < 0.3 * d1[i + 1] and d1[i] > 0.5]
print(f'{len(bad)} jitter frames', sorted({round(b / 30) for b in bad})[:20])
sys.exit(1 if bad else 0)
