/**
 * Shared chalkboard content for Math World.
 *
 * Every campus scatters outdoor chalkboards tagged with a math topic.
 * This module renders the actual chalk writing (canvas texture) and
 * carries a short blurb for the info card, so all campuses share one
 * look and one source of content.
 *
 * Usage inside a scene's createChalkboard(name):
 *
 *   import { chalkTexture, chalkDescription } from '../shared/chalkboards.js';
 *   const face = new THREE.Mesh(
 *       new THREE.PlaneGeometry(2.6, 1.6),
 *       new THREE.MeshBasicMaterial({ map: chalkTexture(name) })
 *   );
 *   face.position.set(0, 1.85, 0.09);   // just in front of the slate
 *   g.add(face);
 *   g.userData.description = chalkDescription(name);
 */

import * as THREE from 'three';
import { GLYPHS, MATH } from './chalkMath.js';

export const CHALK_TOPICS = {
    'Mathematics Encounter': {
        lines: ['An idea is taking shape', 'Interactive encounter', 'coming soon'],
        description: 'A future interactive mathematics encounter will live here. Explore the campus while this space is being prepared.'
    },
    // ---- UCSC ----
    'Algebra': {
        lines: [String.raw`x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}`, String.raw`(a+b)^2 = a^2 + 2ab + b^2`, String.raw`x^5 - x - 1 \ \text{: not solvable!}`],
        description: 'From quadratic formulas to the impossibility of solving the general quintic — the study of equations and the structures they generate.'
    },
    'Geometry': {
        lines: [String.raw`a^2 + b^2 = c^2`, String.raw`A = \pi r^2`, String.raw`\alpha + \beta + \gamma = \pi`],
        description: 'Shapes, distances, and angles — the oldest branch of mathematics, from Euclid’s postulates to the curvature of space itself.'
    },
    'Calculus': {
        lines: [String.raw`\tfrac{d}{dx}\, e^x = e^x`, String.raw`\int_0^\infty e^{-x^2}\, dx = \frac{\sqrt{\pi}}{2}`, String.raw`e^{i\pi} + 1 = 0`],
        description: 'The mathematics of change. Derivatives measure instantaneous rates; integrals accumulate them back. Euler’s identity ties it all together.'
    },
    'Linear Algebra': {
        lines: [String.raw`Av = \lambda v`, String.raw`\det(AB) = \det(A)\det(B)`, String.raw`\operatorname{rank} + \operatorname{nullity} = n`],
        description: 'Vectors, matrices, and the eigenvalue problems that power everything from quantum mechanics to search engines.'
    },
    'Number Theory': {
        lines: [String.raw`\zeta(s) = \prod_p \frac{1}{1 - p^{-s}}`, String.raw`a^p \equiv a \pmod{p}`, String.raw`\pi(x) \sim \frac{x}{\ln x}`],
        description: 'The queen of mathematics: primes, congruences, and the Riemann zeta function, whose zeros encode the rhythm of the primes.'
    },

    // Boards of the seminar room in McHenry Library
    'The Ping-Pong Lemma': {
        lines: [String.raw`a^n(X_b) \subset X_a, \quad b^n(X_a) \subset X_b \quad (n \neq 0)`, String.raw`\Longrightarrow\ \langle a, b \rangle \cong F_2`],
        description: 'Two players, a and b, each own a region, and every power of one throws the other region into its own. Follow a point: a word in a and b moves it, so no word is trivial, and the group is free.'
    },
    'An Example': {
        lines: [String.raw`a = \begin{pmatrix} 1 & 2 \\ 0 & 1 \end{pmatrix}, \quad b = \begin{pmatrix} 1 & 0 \\ 2 & 1 \end{pmatrix}`, String.raw`|x| < |y| \ \Rightarrow\ |x + 2ny| > |y|`],
        description: 'Two shears of the plane. Powers of the first push steep vectors into the flat region, powers of the second push flat vectors into the steep one, and the ping-pong lemma says they generate a free group.'
    },
    'A Question': {
        lines: [String.raw`A_t = \begin{pmatrix} 1 & t \\ 0 & 1 \end{pmatrix}, \quad B_t = \begin{pmatrix} 1 & 0 \\ t & 1 \end{pmatrix}`, String.raw`t \ge 2 \ \Rightarrow\ \text{free}`, String.raw`\text{What about smaller } t \,?`],
        description: 'With entries of two or more the two shears play ping-pong and the group is free. Below two the regions overlap and the game breaks down. For some values the group is still free, for others it is not, and in general it is hard to tell.'
    },

    // ---- Berkeley ----
    'Differential Geometry': {
        lines: [String.raw`\int_M K\, dA = 2\pi\chi(M)`, String.raw`\nabla_X Y - \nabla_Y X = [X, Y]`, String.raw`\text{geodesics: } \nabla_{\dot\gamma}\, \dot\gamma = 0`],
        description: 'Curvature meets topology. The Gauss–Bonnet theorem says total curvature is a topological invariant — bend a surface all you like, the integral never changes.'
    },
    'Algebraic Geometry': {
        lines: [String.raw`V(I) \subset \mathbb{A}^n`, String.raw`g = \frac{(d-1)(d-2)}{2}`, String.raw`\operatorname{Spec} \mathbb{Z}`],
        description: 'Geometry through the lens of polynomial equations. Curves, surfaces, and schemes — where algebra draws pictures.'
    },
    'Dynamical Systems': {
        lines: [String.raw`x_{n+1} = r\, x_n (1 - x_n)`, String.raw`\lambda = \lim_{n\to\infty} \tfrac{1}{n} \ln \| Df^n \|`, String.raw`\text{period } 3 \Rightarrow \text{chaos}`],
        description: 'Iterate a simple rule and watch order dissolve into chaos. The logistic map and Lyapunov exponents measure how quickly prediction fails.'
    },
    'Probability': {
        lines: [String.raw`P(A \mid B) = \frac{P(B \mid A)\, P(A)}{P(B)}`, String.raw`\frac{S_n - n\mu}{\sigma\sqrt{n}} \Rightarrow N(0,1)`, String.raw`E[X+Y] = E[X] + E[Y]`],
        description: 'The calculus of uncertainty — Bayes’ rule and the central limit theorem. Add up many independent, identically distributed quantities with a finite, nonzero spread, and the total follows the bell curve.'
    },
    'Mathematical Logic': {
        lines: [String.raw`\mathrm{PA} \nvdash \operatorname{Con}(\mathrm{PA})`, String.raw`\forall x\, \exists y\, (y > x)`, String.raw`\vdash \ \text{ vs } \ \vDash`],
        description: 'What can be proved, and what provably can’t. Gödel showed that, if Peano arithmetic is consistent, it cannot prove its own consistency — mathematics studying its own limits.'
    },
    'SLMath Common Area': {
        lines: [String.raw`\pi_1(S^1) = \mathbb{Z}`, 'tea @ 15:30', 'next talk: Simons Aud.'],
        description: 'The common-room board at the Simons Laufer Mathematical Sciences Institute, where visiting mathematicians sketch ideas between tea and talks.'
    },

    // ---- UCSB ----
    'Geometric Topology': {
        lines: [String.raw`\chi = 2 - 2g`, String.raw`\pi_1(S^3 \setminus K)`, 'Thurston: 8 geometries'],
        description: 'Knots, surfaces, and 3-manifolds. Thurston’s geometrization — proved via Ricci flow — classified all the shapes a 3-dimensional universe can take.'
    },
    'Operator Algebras': {
        lines: [String.raw`\| a^* a \| = \| a \|^2`, String.raw`\mathrm{II}_1 \text{ factor: } \operatorname{tr}(1) = 1`, String.raw`B(H) \supset K(H)`],
        description: 'Infinite-dimensional linear algebra: C*-algebras and von Neumann factors, the natural language of quantum mechanics.'
    },
    'Conformal Field Theory': {
        lines: [String.raw`[L_m, L_n] = (m-n) L_{m+n} + \tfrac{c}{12}(m^3 - m)\, \delta_{m+n,0}`, String.raw`c = \tfrac{1}{2} \text{ : Ising}`, String.raw`T(z) = \sum_n L_n z^{-n-2}`],
        description: 'Quantum field theory with angle-preserving symmetry. The Virasoro algebra’s central charge classifies critical phenomena: one half is the Ising model at its phase transition.'
    },
    'Mirror Symmetry': {
        lines: [String.raw`h^{1,1}(X) = h^{2,1}(\check{X})`, String.raw`\text{quintic} \subset \mathbb{P}^4`, String.raw`n_1 = 2875 \text{ lines}`],
        description: 'A duality from string theory: Calabi–Yau spaces come in mirror pairs that swap their Hodge numbers. It predicted the count of 2875 lines on the quintic — and much more.'
    },
    'Ergodic Theory': {
        lines: [String.raw`\frac{1}{N} \sum_{n=0}^{N-1} f(T^n x) \to \int f\, d\mu`, String.raw`\mu(T^{-1}A) = \mu(A)`, String.raw`\text{mixing} \Rightarrow \text{ergodic}`],
        description: 'When time averages equal space averages. Birkhoff’s theorem underlies statistical mechanics: follow one orbit long enough and it samples the whole space.'
    },
    'Partial Differential Equations': {
        lines: [String.raw`\frac{\partial u}{\partial t} = \Delta u`, String.raw`\Box u = 0`, String.raw`\Delta u = 0 \Rightarrow \text{mean value property}`],
        description: 'Heat spreading, waves propagating, potentials balancing — the equations that model the continuous physical world, one derivative at a time.'
    }
};

const FALLBACK = {
    lines: ['More mathematics here soon', '(chalk pending)'],
    description: 'An outdoor chalkboard, waiting for the next idea.'
};

/**
 * Chalk-written slate face as a CanvasTexture.
 * Not cached: scene teardown disposes location textures, so each
 * scene load draws its own copies (cheap — a handful of canvases).
 */
export function chalkTexture(name) {
    const topic = CHALK_TOPICS[name] || FALLBACK;
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 640;
    const ctx = canvas.getContext('2d');

    // Slate background with a faint wash of erased chalk
    ctx.fillStyle = '#1A4030';
    ctx.fillRect(0, 0, 1024, 640);
    for (let i = 0; i < 14; i++) {
        // Deterministic smudges (no Math.random — stable across loads)
        const t = i / 14;
        const x = 80 + 870 * ((t * 7.31) % 1);
        const y = 60 + 520 * ((t * 3.77 + 0.31) % 1);
        const r = 60 + 90 * ((t * 5.13 + 0.62) % 1);
        const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, 'rgba(235, 235, 220, 0.05)');
        grad.addColorStop(1, 'rgba(235, 235, 220, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }

    const chalkFont = '"Chalkboard SE", "Comic Sans MS", "Segoe Print", cursive';

    // Title, underlined
    ctx.fillStyle = '#F2EDDC';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let titleSize = 78;
    ctx.font = `${titleSize}px ${chalkFont}`;
    while (ctx.measureText(name).width > 920 && titleSize > 40) {
        titleSize -= 4;
        ctx.font = `${titleSize}px ${chalkFont}`;
    }
    ctx.fillText(name, 512, 105);
    ctx.strokeStyle = 'rgba(242, 237, 220, 0.85)';
    ctx.lineWidth = 4;
    const tw = Math.min(ctx.measureText(name).width, 920);
    ctx.beginPath();
    ctx.moveTo(512 - tw / 2, 160);
    ctx.lineTo(512 + tw / 2 + 14, 164);
    ctx.stroke();

    // Chalk lines, slightly uneven like handwriting
    const lines = topic.lines;
    // Rows share the space below the title in proportion to their height; what is left over goes between them.
    const TOP = 182, ROOM = 430, tall = lines.map(l => (MATH[l] ? Math.max(1.15, MATH[l].h) : 1.15)), sum = tall.reduce((a, b) => a + b, 0), EM = Math.min(66, ROOM * 0.9 / sum), space = (ROOM - EM * sum) / lines.length;
    let edge = TOP + space / 2;
    const rows = tall.map(h => { const y = edge + h * EM / 2; edge += h * EM + space; return y; });
    lines.forEach((line, i) => {
        const math = globalThis.Path2D && MATH[line], y0 = rows[i], turn = (i % 2 === 0 ? -1 : 1) * 0.012;
        if (math) {             // typeset LaTeX, drawn as outlines (see devTools/chalkMath.mjs)
            const em = Math.min(EM, 930 / math.w);
            ctx.save(); ctx.translate(512, y0); ctx.rotate(turn); ctx.scale(em, em); ctx.translate(-math.w / 2, 0);
            ctx.fillStyle = ctx.strokeStyle = '#F2EDDC';
            for (const [id, a, b, c, d, e, f] of math.g) { ctx.save(); ctx.transform(a, b, c, d, e, f); const p = new Path2D(GLYPHS[id]); ctx.fill(p); ctx.lineWidth = 0.022 / Math.abs(a || 1); ctx.lineJoin = 'round'; ctx.stroke(p); ctx.restore(); }
            ctx.restore();
            return;
        }
        let size = 56;
        ctx.font = `${size}px ${chalkFont}`;
        while (ctx.measureText(line).width > 930 && size > 28) {
            size -= 3;
            ctx.font = `${size}px ${chalkFont}`;
        }
        const y = rows[i];
        const tilt = (i % 2 === 0 ? -1 : 1) * 0.012;
        ctx.save();
        ctx.translate(512, y);
        ctx.rotate(tilt);
        ctx.fillStyle = i === 0 ? '#F2EDDC' : 'rgba(242, 237, 220, 0.92)';
        ctx.fillText(line, 0, 0);
        ctx.restore();
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

/** Info-card blurb for a chalkboard topic. */
export function chalkDescription(name) {
    return (CHALK_TOPICS[name] || FALLBACK).description;
}
