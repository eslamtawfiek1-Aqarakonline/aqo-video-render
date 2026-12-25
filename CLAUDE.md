# Working on the video factory

**The basic rule (Islam, Dec 25 2026): a fix is for the factory, never for one plot.** An error seen in one video is a fault in how
every video is made. This holds for every fix since the project began, not only the newest.

1. Find the real cause in the shared code or in the map pack (`city/`), and fix it there. No plot number, district name or place name
   in a condition; if the map data is wrong, correct it for every plot with the same fault (`scripts/plot/build_pack/`).
2. Add a line that catches the error to `scripts/plot/check_everywhere.py`. It takes plots from every mujawara and district, not a list
   made by hand. The plot that showed the error also gets a case in `check_plots.py`.
3. Run both, plus `check-look.mjs` and `check-duration.mjs`, before asking to merge. An older fix that breaks is an error too.
4. A warning never stops a render: tell the person with the video.

The gates and what each one covers are in README.md, «Quality gates».
