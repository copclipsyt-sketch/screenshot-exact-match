<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Linting

The `lint` script runs Oxlint with the rules in `oxlint.config.ts`.
Run it after changing code and fix each finding in the code: do not disable a
rule, add an ignore or add a cast. Fix type errors first.

Common findings:

- Unhandled promise: `await` it, return it or give it a `.catch()`. Use `void`
  only when a failure needs no handling.
- `as` cast: check the value instead.
- `sort()` or `reverse()`: use `toSorted()` or `toReversed()`.
- Impure render: read the clock, random values and refs in an effect or a
  handler.
- Component defined inside a component: move it to module level.
- File over 600 lines: move a component, hook or helper into its own file.

## Site architecture

- Copy and facts live in `src/site/content.ts`; the page, FAQ and JSON-LD (`src/site/seo.ts`) all read from it. Why: names and answers must be identical everywhere.
- The page is server-rendered static markup; scroll motion is wired imperatively in `src/site/motion.ts`, loaded in an effect. Hidden or pinned states apply only under `html.is-motion`. Why: content stays readable without JS and with reduced motion.
- 3D is plain three.js (no React Three Fiber) in `src/site/three/`: one WebGL renderer draws each chapter and copies it into that chapter's 2D canvas; one `build*()` function per chapter in `builders.ts`. Why: one GPU context for four stages, lazy-loaded off the first paint.
- The 3D is built on three.js with the `3d-game` skill. Before any change to the 3D, its rendering or its performance, small fixes included, read that skill when it is in your skill list. Why: flicker, freezes and lag in a three.js scene have causes that the obvious fix misses.
- three, gsap and lenis are pinned to exact versions. Why: the user asked for pinned libraries.
- The admin portal lives under `src/routes/_authenticated/` with its UI in `src/site/admin/`; every admin server function runs as the signed-in caller and checks `has_role(..., 'admin')` before reading or deleting. Why: the page gate alone does not protect the data.
