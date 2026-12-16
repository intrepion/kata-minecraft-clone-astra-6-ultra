import { test, expect } from './coverage-fixture';

test('keyboard guide, focus recovery, hotbar scrolling and returning to spawn', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: /let.s build/i }).click();
  await expect
    .poll(() =>
      page.evaluate(() => !!(window as any).__BLOCKFIELD__?.state.playing),
    )
    .toBe(true);
  const canvas = page.locator('#game-canvas');
  await page.keyboard.press('h');
  const dialog = page.getByRole('dialog');
  await expect(
    dialog.getByRole('heading', { name: /little nudge/i }),
  ).toBeVisible();
  const close = dialog.getByRole('button', { name: 'Close dialog' });
  await expect(close).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(close).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await close.click();
  await expect(dialog).toBeHidden();
  await canvas.dispatchEvent('wheel', { deltaY: -80 });
  await expect
    .poll(() =>
      page.evaluate(() => (window as any).__BLOCKFIELD__.state.selected),
    )
    .toBe(8);

  await page.keyboard.press('f');
  await page.keyboard.press('m');
  expect(
    await page.evaluate(() => (window as any).__BLOCKFIELD__.state.muted),
  ).toBe(true);
  await page.keyboard.press('r');
  expect(
    await page.evaluate(() => (window as any).__BLOCKFIELD__.player.flying),
  ).toBe(false);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(
    dialog.getByRole('heading', { name: /breather/i }),
  ).toBeVisible();
  await dialog.getByRole('button', { name: /back to the good stuff/i }).click();
  await expect(dialog).toBeHidden();
  await expect
    .poll(() =>
      page.evaluate(() => (window as any).__BLOCKFIELD__.state.playing),
    )
    .toBe(true);
});

test('private-browser storage and pointer-lock rejection fall back to interactive drag', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => {
      throw new DOMException('Blocked storage', 'SecurityError');
    };
    Storage.prototype.setItem = () => {
      throw new DOMException('Blocked storage', 'SecurityError');
    };
    HTMLCanvasElement.prototype.requestPointerLock = async () => {
      throw new DOMException('Pointer lock unavailable', 'NotAllowedError');
    };
  });
  await page.goto('/');
  await page.getByRole('button', { name: /let.s build/i }).click();
  await expect(page.getByText(/click and drag to look around/i)).toBeVisible();
  const yaw = await page.evaluate(
    () => (window as any).__BLOCKFIELD__.player.yaw,
  );
  const bounds = (await page.locator('#game-canvas').boundingBox())!;
  const x = bounds.x + bounds.width / 2,
    y = bounds.y + bounds.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 80, y + 15, { steps: 4 });
  await page.mouse.up();
  expect(
    await page.evaluate(() => (window as any).__BLOCKFIELD__.player.yaw),
  ).not.toBe(yaw);

  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(
    page.getByText(/browser could not save this world/i),
  ).toBeVisible();
  await page.getByRole('button', { name: /back to the good stuff/i }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('unavailable WebGL presents the recovery action without an active game', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...options) {
      if (type.toString().startsWith('webgl')) return null;
      return Reflect.apply(getContext, this, [type, ...options]);
    } as typeof getContext;
  });
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: /help getting started/i }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Try again', exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => Object.hasOwn(window, '__BLOCKFIELD__')),
  ).toBe(false);
});

test('build attempts, panel backdrop and backgrounding preserve the saved session', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.requestPointerLock = async () => {
      throw new DOMException('Pointer lock unavailable', 'NotAllowedError');
    };
  });
  await page.goto('/');
  await page.getByRole('button', { name: /let.s build/i }).click();
  const gameCanvas = page.locator('#game-canvas');
  await expect(gameCanvas).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowRight');
  await page.evaluate(() => {
    const game = (window as any).__BLOCKFIELD__;
    game.player.position.set(0, 30, 0);
    game.player.flying = true;
    game.player.pitch = 1.25;
  });
  await expect
    .poll(() =>
      page.evaluate(() => {
        const game = (window as any).__BLOCKFIELD__;
        return game.camera.position.distanceTo(game.player.eyePosition) < 0.01;
      }),
    )
    .toBe(true);
  await page.keyboard.press('q');
  await expect(page.getByText(/closer to a block/i)).toBeVisible();
  await gameCanvas.dispatchEvent('contextmenu', { cancelable: true });
  await page.keyboard.press('e');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: /sand/i }).click();
  await expect
    .poll(() =>
      page.evaluate(() => (window as any).__BLOCKFIELD__.state.selected),
    )
    .not.toBe(0);
  await page.locator('.panel-overlay').dispatchEvent('click');
  await expect(dialog).toBeHidden();
  await page.evaluate(() => {
    // On a background transition, the same event handler must both save and pause.
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(dialog).toBeVisible();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem('blockfield.world.v1')!).selected,
    ),
  ).not.toBe(0);
  await page.evaluate(() => {
    Reflect.deleteProperty(document, 'hidden');
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(dialog).toBeVisible();
});

test('explore starts flying, losing pointer capture pauses, and sound-free mode stays playable', async ({
  page,
}) => {
  await page.addInitScript(() => {
    let locked: Element | null = null;
    Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => locked });
    HTMLCanvasElement.prototype.requestPointerLock = async function () {
      locked = this;
      document.dispatchEvent(new Event('pointerlockchange'));
    };
    document.exitPointerLock = () => {
      locked = null;
      document.dispatchEvent(new Event('pointerlockchange'));
    };
    Object.defineProperty(window, 'AudioContext', { configurable: true, value: undefined });
    Object.defineProperty(window, 'webkitAudioContext', { configurable: true, value: undefined });
  });
  await page.goto('/');
  await page.keyboard.press('8');
  await expect.poll(() => page.evaluate(() => (window as any).__BLOCKFIELD__?.state.started)).toBe(false);
  await page.getByRole('button', { name: 'Explore the world' }).click();
  await expect.poll(() => page.evaluate(() => (window as any).__BLOCKFIELD__.player.flying)).toBe(true);
  const canvas = page.locator('#game-canvas');
  const yaw = await page.evaluate(() => (window as any).__BLOCKFIELD__.player.yaw);
  await canvas.dispatchEvent('mousemove', { bubbles: true, movementX: 40, movementY: 0 });
  await expect.poll(() => page.evaluate(() => (window as any).__BLOCKFIELD__.player.yaw)).not.toBe(yaw);
  await page.keyboard.press('9');
  await expect.poll(() => page.evaluate(() => (window as any).__BLOCKFIELD__.state.selected)).toBe(8);
  await page.evaluate(() => document.exitPointerLock());
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as any).__BLOCKFIELD__.state.playing)).toBe(false);
  await page.getByRole('button', { name: /back to the good stuff/i }).click();
  await expect.poll(() => page.evaluate(() => (window as any).__BLOCKFIELD__.state.playing)).toBe(true);
});

test('clouds wrap as they drift and view distance and night update the actual scene', async ({ page }) => {
  await page.goto('/');
  const atmosphere = await page.evaluate(async () => {
    const modulePath = '/src/atmosphere.ts';
    const threePath = '/node_modules/three/build/three.module.js';
    const [{ Atmosphere }, THREE] = await Promise.all([import(modulePath), import(threePath)]);
    const scene = new THREE.Scene();
    const sky = new Atmosphere(scene);
    const cloudLayer = scene.children.find((child: any) => child.isGroup);
    const edge = cloudLayer.children[0];
    edge.position.x = 149.99;
    sky.setDay(false);
    sky.setDistance(80);
    sky.update(0.1);
    const fog = [scene.fog.near, scene.fog.far];
    const opacity = scene.children.find((child: any) => child.isPoints).material.opacity;
    return { x: edge.position.x, fog, opacity, count: cloudLayer.children.length };
  });
  expect(atmosphere.x).toBe(-150);
  expect(atmosphere.fog).toEqual([48, 132]);
  expect(atmosphere.opacity).toBeGreaterThan(0);
  expect(atmosphere.opacity).toBeLessThan(0.85);
  expect(atmosphere.count).toBe(14);
});
