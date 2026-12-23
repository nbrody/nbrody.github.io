# Graded local terrain

The Berkeley, UCSB, downtown Santa Barbara and Topanga level meshes combine
regional elevation with their existing authored terrain. The callback is
relative to the location origin. It may use a procedural regional fallback
when measured elevation is missing, so the scene cannot claim measured coverage
for every sample. Local paths, plaza and building footprints, the compressed
SLMath hill, Topanga's creek and road corridor, and UCSB's fixed lagoon and
coastline retain authored grading. Regional relief grows in the surrounding
terrain and blends toward the regional patch boundary where this is safe.
UCSB's fixed coastal-water datum remains authored at the southern boundary,
which can leave a seam with regional terrain there.

This is a gameplay-oriented interpretation of real terrain rather than a
survey-accurate reconstruction. Buildings, paths, compressed landmarks, and
water levels are placed for walkability. `getTerrainHeight` samples the exact
triangle heights used by the rendered local mesh; terrain is excluded from
wall collision. If the callback is absent or returns a non-finite value, the
existing authored height is used.

The downtown Santa Barbara authored terrain at local (0, 0) is approximately
+9.12 m relative to the measured origin; UCSB is +0.6 m and Berkeley is about
−0.3 m. These existing offsets are kept to avoid displacing the fixed
waterfront and interconnected city street geometry. The measured origin and
callback use the same vertical datum, but their placement in these authored
cores is not a calibrated ground-elevation measurement. A future coordinated
street, landmark foundation and waterfront rebuild is needed to remove the
downtown offset safely.
