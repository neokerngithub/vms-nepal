<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Signed-in pages live under `src/routes/_authenticated/`; its layout is the app shell and keeps Map/Records/Converter panels always mounted (CSS-toggled) so state survives tab switches.
- Roles live in `public.user_roles` (admin/valuator/guest) checked via `has_role`; verification status is enforced by the `profiles_guard` trigger, never by client code.
- Public screens read other users only via the `profile_directory` view, since `profiles` holds private NEC/DEAN numbers.
- Leaflet is browser-only: load map components with `React.lazy` so SSR never imports it. Shared sheets (add/edit, detail, report) open through the tiny store in `src/lib/ui-store.ts` so Map and Records can both trigger them.
- Record removal synchronizes `status` and `is_deleted` through database triggers; only admins can remove or restore, preserving existing map/list visibility.
- Administrative oversight uses authenticated database RPCs that validate `has_role` before returning private queues or executing destructive actions; permanent deletion is limited to the recycle bin.
- Audit history is append-only for app users and written by database triggers, so actions from every application surface are retained after entity deletion.
- Admin presentation and pure oversight calculations live outside route modules; leaf routes never import shared UI from other leaf routes to avoid route code-splitting errors.
- Map inspection uses abortable browser-side reverse geocoding and shared pure address/prefill helpers; only explicit ward values populate Ward, preventing locality names from being mislabeled.
- Rate PDFs render in a lazily imported react-pdf module with a matching bundled pdfjs-dist worker; external Google viewing is opt-in to avoid silently sharing private signed links.
- Leaflet branding is disabled through the attribution prefix, but visible basemap source credits remain to comply with tile-provider licensing.
- Android APK builds load the prerendered static `dist/client` bundle locally via Capacitor (`webDir: "dist/client"`, no `server.url`) with locally bundled fonts; `src/routes/native-auth.tsx` bridges managed Google OAuth back to `com.vms.meae://login-callback`.
- Offline persistence is user-scoped (`src/lib/offline-identity.ts`, `src/lib/offline-cache.ts`, `src/lib/offline-outbox.ts`): record creates/edits/soft-deletes write durably to the local outbox before closing forms and sync idempotently with timestamp compare-and-swap conflict checks.
