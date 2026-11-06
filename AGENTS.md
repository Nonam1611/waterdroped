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

- Keep the water simulation in a client-mounted WebGL canvas with an image fallback; shader rendering and pointer state stay outside React render to maintain continuous animation.
- Define one-touch scenes as browser-safe data in water-scenes and apply them through existing page state; this keeps presets local and preserves independent background and quality settings.
- Keep alternate water looks as smoothly blended uniforms in the existing WebGL shader so they preserve the same canvas, backgrounds, and performance controls.
