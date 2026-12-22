# The Way landing page

The public landing page for The Way.

- Production: [followtheway.io](https://followtheway.io)
- Vercel alias: [the-way-landing.vercel.app](https://the-way-landing.vercel.app)
- Vercel project: [wprebles-projects/the-way-landing](https://vercel.com/wprebles-projects/the-way-landing)
- Repository: [TheWayAI/the-way-landing](https://github.com/TheWayAI/the-way-landing)

`PROJECT.md` covers the site's positioning, logo assets, design tone, and
architecture decisions.

## Local development

```bash
pnpm install
pnpm dev
```

The project is pinned to pnpm 10.15.0 through `package.json`.

## Production validation

```bash
pnpm build
npx tsc --noEmit
```

## Deployment

Vercel builds this repository directly. A push to `main` goes live on
followtheway.io, so push only the exact revision Will has approved. Do not deploy
from the command line: it skips that approval and leaves the live site ahead of
the repository.

To undo a release, promote the previous production deployment in Vercel, then
revert `main` to match it.

The `legacy-v0` remote points at `wpreble/thewayland1.1`, the abandoned v0
version of the site. It is retained for history only and is not deployed.

## Runtime configuration

The intake proxy requires these Vercel environment variables in Production,
Preview, and Development:

- `INTAKE_BASE_URL`
- `INTAKE_SLUG`
- `INTAKE_KEY`

The values are configured in Vercel and must not be committed to source.
