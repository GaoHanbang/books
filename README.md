# Books

Free interactive guides to robotics by [Hanbang Gao](https://gaohanbang.github.io), online at <https://gaohanbang.github.io/books/>.

- **Reinforcement Learning for Robots**: An Interactive Guide
- **Foundation Models for Robots**: An Interactive Guide
- **Thinking in Strains**: An Interactive Guide to Continuum Robots (English and 中文)

Built with Next.js in Nantes and Paris, 2026. AI tools were used for programming, writing and proofreading.

## Working on the books

```bash
npm ci
npm run dev
```

Then open <http://localhost:3000/books/>. `npm run build` writes the static site to `out/`, and `npm test` checks the numerical solvers behind the continuum-robot figures.

| Folder | Contents |
|---|---|
| `content/` | the text of each book, one file per chapter |
| `figures/` | the interactive figures; `kit.tsx` holds the shared colours, controls and 3D engine |
| `components/`, `app/` | page layout and styles |
| `data/` | precomputed results used by some figures |
| `tools/figures.mjs` | takes a picture of every figure and reports overlapping text |

The fonts in `app/fonts` (EB Garamond, Libertinus) are under the SIL Open Font License.
