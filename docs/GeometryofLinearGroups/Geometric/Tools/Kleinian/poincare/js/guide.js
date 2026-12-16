// Each stop points to a live control. The first visible selector wins when
// a computed result or an optional tool isn't available for this group.
function step(target, title, explanation, action) {
    return { target, title, explanation, action };
}

export const chapters = [
    { title: 'Your first domain', summary: 'Camera, faces, generators and sharing', steps: [
        step('#reset-camera', 'Look around the ball',
            'The coloured solid is one tile of hyperbolic space. Its walls separate a basepoint from other points in its orbit.',
            'Drag to rotate and stop the spin. Scroll or pinch to zoom. Try Reset View and Auto-rotate. On phones drag the grip to resize the panel.'),
        step('#toggle-labels', 'Find a pair of faces',
            'A face pairing glues two sides of the tile. Labels like s₁ and s₁⁻¹ describe the same gluing in opposite directions.',
            'Turn on Face Labels. In the Dirichlet view, click a face to see its matrix. Double-click it to roll the tile across it.'),
        step('#isometry-controls|#current-element-display', 'Move by a generator',
            'Each matrix acts by a distance-preserving motion. The buttons below the picture apply your input generators. Info records their product as the Current Element.',
            'Click g₁ and watch the tile move. Hold ⌘ or Ctrl and click it again to apply the inverse.'),
        step('#commands', 'Find a command',
            'Press ⌘K on Mac or Ctrl K elsewhere to search actions across the tabs. On a phone, use Find a command under Group.',
            'Type “proof” and press Enter. To inspect an edge on a touchscreen, tap one wall and long-press its neighbor.'),
        step('#copy-link', 'Share a link and learn shortcuts',
            'A group link records your matrices, constants, basepoint, camera and view options. Save one before loading another group.',
            'Apply edits and wait for computation before copying. Keyboard shortcuts include H for the panel, G for the gallery and ? for help.')
    ]},
    { title: 'Groups and exact input', summary: 'Gallery, matrices, constants and search limits', steps: [
        step('#load-example-btn', 'Load an example group',
            'Load Example lists groups by family. The dice choose one at random. Some cusped examples also link to Dehn Fillings for filling or drilling.',
            'Try Figure eight knot group for cusps, Weeks manifold for a closed example, or Modular group for the plane. Loading replaces the current input.'),
        step('#gallery-btn', 'Explore the gallery',
            'The gallery pairs each group with a camera angle and display settings. A preview loads the whole scene. Its Copy link button lets you keep it without switching.',
            'Press G or click the grid. Filter by style, then pick a preview or press Esc to return.'),
        step('#matrixInputs', 'Enter projective matrices',
            'Rows (a, b) and (c, d) give the map z ↦ (az+b)/(cz+d). The determinant must be nonzero. Scaling all entries by one nonzero number preserves the map.',
            'Use + Add Matrix and enter rows (1, 1) and (0, 1) for a translation. The z̄ switch conjugates z first. Use × to remove a generator.'),
        step('#constants-toggle', 'Use exact constants and roots',
            'Named constants can use earlier ones. Fractions, finite decimals, i, radicals and many trigonometric values support exact arithmetic. A rounded decimal still means that exact decimal.',
            'Open Constants. Add a name such as w, or choose Polynomial root and select a root in the complex plane. Use the name in a matrix.'),
        step('#apply-inputs|#field-status|#addMatrixBtn', 'Apply and check your input',
            'Until you apply an edit, the scene and certificate describe the previous input. The field readout tells you whether algebraic relations can be tested exactly.',
            'Choose Apply edits & compute after a change. Check any outlined entry for an error. The circular arrow recomputes the domain.'),
        step('#deform', 'Open the Deformation Lab',
            'Send the applied group to a separate workspace. Changing a constant there leaves this group intact.',
            'Try a Riley preset. Drag the parameter, then pause for a full check. Open a sample back in Poincaré.'),
        step('#wordLength', 'Set search limits for missing faces',
            'Word Length controls the initial orbit search. Max Faces caps the number of walls. Larger searches cost more time and cannot guarantee a certificate.',
            'If Info reports missing pairings, increase Word Length a little. Raise Max Faces if you hit the cap, then check the certificate again.')
    ]},
    { title: 'Geometry and duality', summary: 'Walls, edge cycles and Delaunay cells', steps: [
        step('#slider-polyhedron', 'Adjust the polyhedron and walls',
            'Polyhedron controls the solid. Walls extends the bisectors beyond the faces so you can see how their half-spaces cut out a tile.',
            'Drag Polyhedron left to fade it, then drag Walls right. Click either bar to toggle it or use the arrow keys for small changes.'),
        step('#toggle-cycles', 'Unwrap an edge or vertex',
            'Edges identified by the face pairings form a cycle. Their colours track the gluing. A dihedral angle measures the opening between two adjacent faces.',
            'In 3D Dirichlet view, turn on Edges & Vertices. Click a vertex, or tap one face and hold its neighbour or use Shift-click. Try Unwrap, then Wrap back up.'),
        step('#toggle-full-domain', 'Compare a symmetric domain',
            'The stabilizer consists of motions fixing the basepoint. If it is nontrivial, a fundamental cone picks out a single piece of the symmetric Dirichlet domain.',
            'When enabled, toggle Full Domain to compare the copies. Turn it off to see the canonical domain and its invariants again.'),
        step('[data-domain="delaunay"]', 'Build the Delaunay domain',
            'The Dirichlet construction separates nearby orbit points. The Delaunay construction joins them. A certified finite-volume example can display a whole fundamental domain made from the dual cells.',
            'Switch to Delaunay. Compare the faces and try double-clicking one. Info lists the new pairings. Switch back to Dirichlet.'),
        step('#duality', 'Explore local duality',
            'Each face corresponds to a Delaunay edge, each edge to a polygon and each finite vertex to a cell. At an ideal vertex only nearby members of the infinite star are drawn.',
            'Try Duality on the Weeks manifold. Pick a feature on the tile or from the menu. Lower Polyhedron to see hidden links and adjust Dual opacity.')
    ]},
    { title: 'Orbits and tilings', summary: 'Cayley graphs, honeycombs and the limit set', steps: [
        step('#toggle-dust', 'Compare dust and orbit points',
            'Dust scatters sample points by hyperbolic volume. Generate Orbit starts from a single basepoint and repeatedly applies generators and their inverses.',
            'Turn on Dust and move by g₁. Switch Dust off, then try Generate Orbit. Look for points accumulating near the boundary.'),
        step('#cayley-s', 'Connect the Cayley graph',
            'A Cayley graph records multiplication by generators. The drawing places each group element at its image of the basepoint. Different elements can land at the same point.',
            'Choose Inputs to connect points using your matrices. Compare Pairings, which uses the geometric generators, then choose Off.'),
        step('#dual-s', 'Show dual bisectors',
            'The Dual layer draws pieces of the bisectors between neighbouring orbit points. The separate Duality tool in Geometry inspects one selected feature in detail.',
            'Use the same Inputs or Pairings setting for Cayley and Dual. Adjust Opacity and see where an edge crosses a bisector.'),
        step('#toggle-tiling', 'Fit tiles together',
            'Tiling displays neighbouring copies of the chosen Dirichlet or Delaunay tile. Faces of adjacent copies match under the gluing maps.',
            'Turn on Tiling. Rotate to find the central cell. Increase Max tiles for a wider patch or reduce it if movement slows.'),
        step('#toggle-honeycomb', 'See the honeycomb',
            'Honeycomb traces the edges of nearby tiles. Dirichlet edges sharing a cycle have the same colour. The drawing shows a finite patch of the tessellation.',
            'Switch on Honeycomb. Adjust Max tiles, then raise Walls and Faces separately to see the surfaces that meet along the edges.'),
        step('#toggle-limitset', 'Explore the limit set',
            'Orbit points accumulate on the sphere at infinity. The display estimates this set by repeatedly reducing boundary points across paired faces.',
            'Try quasiSchottky. Turn on Limit Set and raise Depth. Fine features cost more time. A finite depth gives an approximation.')
    ]},
    { title: 'Rendering and export', summary: 'Palettes, lighting, illustrations and 3D prints', steps: [
        step('#color-palette-select', 'Change palette and theme',
            'The palette colours the faces. Dark and Light change the background and interface. The sun or moon in the header also switches themes.',
            'Compare two palettes on the same tile. Turn on Face Labels in Geometry to track the pairings as colours change.'),
        step('[data-quality="adaptive"]', 'Choose adaptive or fixed quality',
            'Adaptive reduces resolution during motion and combines four samples at rest. Fast smooths a native-resolution frame. Smooth renders more pixels per frame.',
            'Stop Auto-rotate and look at a curved edge. Compare Adaptive with Smooth, then drag the scene to compare responsiveness.'),
        step('#toggle-mirror', 'Try Mirror, Glass Marble and Tie-Dye',
            'Mirror reflects the view at the walls. Glass Marble encases the domain in glass. Tie-Dye folds the picture by wall reflections, which can differ from your group’s face pairings.',
            'Try each effect in the ball. Rotate slowly to watch reflections change. Toggle the active effect off to return to regular shading.'),
        step('#illustration', 'Make a mathematical illustration',
            'Illustration draws a finite-volume 3D domain as vector curves. Hidden edges can be dashed or omitted. Ideal vertices lie on the sphere at infinity.',
            'Enable Illustration and Face Labels. Adjust the angle, ideal vertex labels and hidden edges. Add Duality if you want to show a corresponding cell.'),
        step('#save-svg|#illustration', 'Save SVG or PNG',
            'SVG keeps curves and labels editable. PNG renders the same figure with 3200 pixels on the longer side. Both crop to the drawing and leave a margin.',
            'Turn on Illustration first. Choose Transparent export to place the figure on a slide, then Save SVG or PNG.'),
        step('#export-3mf', 'Print or ray trace a domain',
            'Export .3MF builds a triangular mesh for a slicer. On a local installation, Path Trace can open a separate renderer when the local tracer is running.',
            'Choose the domain to print, export it and inspect the mesh in your slicer. For a flat diagram, use Illustration instead.')
    ]},
    { title: 'Models and navigation', summary: 'The plane, half-space, cusps and flight', steps: [
        step('#toggle-planar', 'Work in the hyperbolic plane',
            'Real projective matrices preserve a hyperbolic plane. Plane (2D) shows the polygon cut out there. The basepoint stays on that plane.',
            'Load Modular group from Group → Load Example. Toggle Plane (2D) and compare the polygon with its 3D view.'),
        step('#view-uhs', 'Switch to upper half-space',
            'This model sends one boundary point to infinity. Geodesic planes appear as vertical planes or hemispheres perpendicular to the floor.',
            'Select Upper Half-Space. Raise Cut at to remove the region above a chosen height. Return it to zero to disable the cut.'),
        step('#toggle-cusp', 'Look down a cusp in the Ford domain',
            'A cusp is an end of the quotient. Cusp View centres one at infinity and displays the Ford domain above the isometric spheres.',
            'Use Figure eight knot group. Open Cusp View, choose a cusp if several exist and toggle Horoballs. Leave Cusp View when finished.'),
        step('#view-inside', 'Fly inside the domain',
            'Inside View puts your eye at the ball’s centre. Move the mouse or drag to look. Click the scene to capture the pointer.',
            'Move with WASD. R/F goes up or down, Q/E rolls, Shift speeds up and Alt slows down. Esc releases the pointer, then Esc leaves flight.'),
        step('#toggle-inside-honeycomb', 'Look through paired faces',
            'Inside Honeycomb shows neighbouring cells as coloured edges. Manifold View continues each ray through the partner of the face it crosses.',
            'Try both views from inside. In Manifold View, look toward a face and see how the next copy continues the space beyond it.')
    ]},
    { title: 'Checking the group', summary: 'Basepoint, stabilizers and certification', steps: [
        step('#bp-x', 'Move the basepoint',
            'The Dirichlet domain depends on the centre you choose. Its faces can change while the group stays the same. Dragging gives a preview and pausing requests the full check.',
            'Drag x, y or z a little. Wait for the status to settle before interpreting the result. Reset returns the centre to the origin of the ball.'),
        step('#explore-point', 'Scan the basepoint map',
            'Colors summarize local incidence patterns. White dots mark stabilizer candidates. A scan refines boundaries using previews and can miss narrow regions.',
            'Choose a slice, drag the ring and watch the new faces. Try Fewest or the symmetry button. Let the full computation finish before using the result.'),
        step('#play-construction', 'Play the construction',
            'Follow the search from the ball to the final cell. Gold marks an orbit image, its bisector and the next cut. A later cut can make an earlier wall redundant.',
            'Choose Build step by step, pause and scrub through the cuts. Drag the ball to see behind a new wall.'),
        step('#embeddings', 'Explore Galois conjugates',
            'Each root gives an embedding of the projective matrix field. The explorer rebuilds the generators using exact polynomials and computes a fresh domain at the origin.',
            'Try Weeks. Pick a different root and compare the projective trace of ab. Open the conjugate in its own tab to inspect its certificate.'),
        step('#play-proof', 'Play the Poincaré proof',
            'Follow the pairing maps, accumulate the angles and matrix around an edge, then check cusp returns and the original generators.',
            'Pause, choose a cycle and try Unwrap in 3D. The player stops on a failed check.'),
        step('#methods', 'Audit and download checks',
            'The input field can be larger than the field needed for projective matrices. Compare the degrees and see which checks use exact arithmetic, higher precision or numerical geometry.',
            'Choose Refine geometry. Read the conflict and unresolved counts, then Save JSON to keep the inputs, words, incidences and results.'),
        step('#stabilizer-info', 'Read the stabilizer test',
            'A distance filter finds possible motions fixing the basepoint. With exact input, candidate tests and closure can use projective arithmetic. The readout names the method used.',
            'Compare the order before and after moving the basepoint. A search limit leaves the order unresolved. “Trivial in this search” describes the search performed.'),
        step('.cert-details', 'Read the certificate',
            'Poincaré’s checks include face pairings, edge cycles, cusp completeness and generation by the pairings. Exact matrix relations and numerical geometry are reported separately.',
            'Open Discreteness certificate. Click a line linked to the picture to locate its face or cycle. Look for the check that explains the status banner.'),
        step('#cert-log', 'Understand an unresolved check',
            'An incomplete check leaves a question open. A nondiscrete verdict has a separate obstruction. A classical certificate can establish discreteness while the domain still has unresolved checks.',
            'Read the first warning. For missing faces revisit the search limits. Treat invariants marked provisional with care.'),
        step('#delaunay-show', 'Read the dual report',
            'The Delaunay report compares cell counts and describes how cells are glued into a fundamental domain. It explains why the construction is unavailable for some inputs.',
            'Compare the face counts. Choose Show the Delaunay domain and click a listed pairing to see the corresponding motion.')
    ]},
    { title: 'Elements and invariants', summary: 'Words, presentations, geodesics and fields', steps: [
        step('#std-generators-list', 'Read a geometric generator',
            'The standard geometric generators are face pairings written in your original matrices. The presentation records relations among the pairings. Current Element shows the accumulated word and matrix.',
            'Apply a geometric generator and compare the word with Current Element above it. Hold an on-screen generator or use ⌘/Ctrl-click for its inverse.'),
        step('#word-input', 'Build and store a word',
            'Lowercase a and b mean the first two generators. Capitals mean inverses. With two generators, a b A B is their commutator.',
            'Type a b A B or g1 g2^-1 g1^2 and press Store. Click the saved row to apply it. You can also store the current element or remove a row with ×.'),
        step('#invariants-content', 'Read the invariants summary',
            'Volume measures a fundamental region. H₁ is the abelianization. Torsion reports finite orders, and the cusp shape describes the translation lattice of a rank-two cusp.',
            'Check the certificate first. Compare the cusp entries of Figure eight knot group and the closed Weeks manifold. Turn off Full Domain for invariants.'),
        step('.inv-copy|#invariants-content', 'Take a presentation to GAP',
            'The simplified presentation uses generator changes and eliminations. The dictionary relates its generators to yours. A second presentation in the input generators appears when available.',
            'Find Presentation under Invariants and use Copy for GAP on the version you want. Check for warnings about missing relations.'),
        step('.inv-table|#invariants-content', 'Trace a closed geodesic',
            'In the length spectrum, ℓ measures translation along an axis and θ measures rotation about it. The table lists short closed geodesics found by the search.',
            'Leave Cusp View. Click a row to draw its geodesic in the Dirichlet domain. Click it again to clear it, or use ▶ to apply its element.'),
        step('.inv-section:last-child|#invariants-content', 'Inspect the trace field',
            'For suitable exact input, the invariant trace field records arithmetic information about the group. Its defining polynomial, degree and real and complex places help distinguish examples.',
            'Read the integrality and arithmeticity entries when present. Check whether a discriminant refers to the polynomial or to the field.')
    ]}
];

export const steps = chapters.flatMap(chapter =>
    chapter.steps.map((s,i) => ({...s,chapter,number:i+1})));

const normalize = s => s.normalize('NFKD').toLowerCase()
    .replace(/[\u0300-\u036f]/g,'').replace(/[–—-]/g,' ')
    .replace(/\b(cusp|wall|stabilizer|word|generator|label|example|shortcut|geodesic|field|face|vertex|edge|pairing|matrix|orbit|group)s\b/g,'$1')
    .replace(/\bmatrices\b/g,'matrix').replace(/\bvertices\b/g,'vertex');

// Rank direct matches ahead of incidental mentions in another step.
const index = steps.map(s => ({
    step:s,
    title:normalize(s.title),
    text:normalize([s.title,s.explanation,s.action].join(' ')),
    chapter:normalize(s.chapter.title)
}));
export function searchSteps(query) {
    const words = normalize(query).trim().split(/\s+/);
    const matches = text => words.every(word => text.includes(word));
    const direct = index.filter(i => matches(i.text));
    const results = direct.length ? direct : index.filter(i => matches(i.chapter));
    return results.sort((a,b) => Number(matches(b.title))-Number(matches(a.title))).map(i => i.step);
}
