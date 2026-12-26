#!/usr/bin/env python3
"""The few sounds of the industrial films, made here from noise and sine waves (no library, no licence): public/sfx/ind_*.wav
   shutter: a roller door goes up. sweep: air when the picture changes. tick: a measured line snaps to its end."""
import wave
import numpy as np
SR = 44100; R = np.random.default_rng(7)
def band(x, lo, hi):
    F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(F * np.exp(-(np.log((f + 1) / np.sqrt(lo * hi)) / (np.log(hi / lo) / 2)) ** 4), len(x))
def save(name, x, peak):
    x = x / np.abs(x).max() * peak; k = int(.006 * SR); x[:k] *= np.linspace(0, 1, k); x[-k:] *= np.linspace(1, 0, k)
    with wave.open(f'public/sfx/ind_{name}.wav', 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
t = np.arange(int(2.1 * SR)) / SR; e = np.clip(t / .25, 0, 1) * np.clip((2.1 - t) / .35, 0, 1); ph = np.cumsum(13 + 4 * np.sin(np.pi * t / 2.1)) / SR; slat = np.exp(-((ph % 1) * 9)) # each slat knocks as it meets the drum
save('shutter', e * (band(R.normal(size=len(t)), 90, 420) * .9 + band(R.normal(size=len(t)), 700, 2600) * slat * 1.5), .55)
t = np.arange(int(1.1 * SR)) / SR; n = band(R.normal(size=len(t)), 250, 900) * np.exp(-((t - .42) / .20) ** 2) + .5 * band(R.normal(size=len(t)), 900, 3800) * np.exp(-((t - .52) / .15) ** 2); save('sweep', n, .5)
t = np.arange(int(.35 * SR)) / SR; save('tick', sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * d) for f, a, d in ((2150, .5, 38), (3420, .3, 55), (980, .4, 30))) + band(R.normal(size=len(t)), 2000, 6000) * np.exp(-t * 220) * .5, .4)
