# Deadlock
- Build a desktop-browser single-player 3D arena in the managed web package, no new API or tables.
- Screens: ready console, armory overlay, controls, game HUD, paused and victory/defeat states.
- Controls: WASD; Escape jump with Space browser fallback; Shift sprint, Ctrl crouch, Shift+Ctrl slide; right shoot, left held scope; 1 primary, 2 secondary, 3 knife, 4 selected utility. Automatic reload.
- Implement procedural scene, bots, three waves, equipment and settings, then build and browser-test.
- Control revision: R (manual reload), Q/wheel (primary → sidearm → knife), 1/2/3 (frag/smoke/flash), all three stocked, select and then right-click to throw; add Butterfly Knife and update all control copy.
- Phone/share pass: same web app; multitouch overlay with per-pointer capture; safe-area HUD and fixed mobile viewport; desktop bindings unchanged; share panel encodes the published HTTPS URL locally. Build passed; public publishing remains a Runable UI step.
