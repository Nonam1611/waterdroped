# Liquid Serenity

Create a highly realistic interactive water ripple effect.
Simulate a calm, flat water surface viewed from above. When the user clicks, taps, or drags on the surface, generate smooth concentric circular ripples that propagate outward from the interaction point. The ripples should gradually decrease in amplitude and disappear naturally over time.
The water surface should have subtle reflections, realistic light distortion, soft highlights, and gentle wave interference when multiple ripples overlap. The effect must feel fluid, continuous, and physically believable rather than like a simple 2D animation.
Add optional raindrops that randomly fall onto the surface and create small circular ripples. Support multiple simultaneous ripple sources and realistic interaction between overlapping waves.
Keep the animation smooth at 60 FPS, responsive to touch and mouse input, with no visible lag. Use GPU acceleration such as WebGL or a fragment shader when possible.
Visual style: realistic water, clean surface, soft natural lighting, subtle blue-green tones, seamless animation, high-quality fluid simulation.
Interaction:
Tap/click → create a ripple
Drag → continuously generate small ripples
Hold → stronger/larger ripple
Multiple taps → overlapping wave interference
Optional rain mode → automatic random ripples
The final result should resemble a realistic water ripple simulation app/live wallpaper, with an elegant and relaxing appearance.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://waterdroped.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/5f4d4fdd-ff3b-4c94-b52f-da71a8501f5c).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
