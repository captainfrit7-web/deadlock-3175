# Deadlock: Freightyard

A desktop-browser, single-player low-poly FPS prototype. Run `bun install` and `bun run dev` from the project root. Open the web port printed by Vite. There are no accounts or multiplayer services; gameplay and saved loadouts run in the browser.

- `packages/web/src/web/pages/index.tsx`: terminal, armory, match HUD and results.
- `packages/web/src/web/game/engine.ts`: input, movement, enemy AI, hit detection, reloads, regenerating health, utility and waves.
- `packages/web/src/web/game/arena.ts`: procedural map and collision volumes.
- `packages/web/src/web/game/models.ts`: procedural first-person equipment and bot models.
- `packages/web/src/web/game/equipment.ts`: weapon and loadout definitions.

Bindings: WASD moves; Escape or Space jumps; tap Shift while moving on the ground to slide; hold Ctrl to crouch. Right-click uses the selected item; hold left-click to aim down sights. Q or the mouse wheel cycles the primary, sidearm and knife; when holding tactical equipment, it returns to the last weapon. 1, 2 and 3 equip frag, smoke and flash respectively. Right-click to throw the selected tactical. R reloads manually; empty magazines still reload automatically. Each elimination adds a spare magazine, and health starts regenerating after two seconds without damage. In browsers that reserve Escape to release mouse lock, Space jumps without releasing the lock.
