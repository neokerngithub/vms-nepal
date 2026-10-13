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
