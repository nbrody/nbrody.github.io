# Sign Studio

Serve MathWorld over HTTP and open `/mathWorld/devTools/signStudio/` to compose a sign, preview it, adjust dimensions and mounting, and copy its use in a level. The studio uses the shared MathWorld palette and the bundled Three.js module.

## Create a sign

```js
import { createSign } from '../../devTools/signStudio/signs.js';

const sign = createSign({
  title: 'Red Rock Crossing', subtitle: 'Oak Creek · Viewpoint',
  preset: 'park', width: 4, height: 1.6,
  mount: 'post', arrow: 'right'
});
sign.position.set(x, getTerrainHeight(x, z), z);
sign.rotation.y = facingYaw;
group.add(sign);
```

`preset` is `park`, `civic`, or `neon`; these use a common muted palette with site-appropriate accents. `arrow` is `none`, `left`, or `right`. Text is drawn into a private canvas texture with a font that shrinks to fit; exceptionally long text is truncated with an ellipsis. Width and height are in world units and must be positive finite numbers.

`mount: 'post'` places the origin on the ground. `mount: 'wall'` places the origin at the panel center; position it just in front of the wall. In both cases the readable face is local **+Z**. Rotate around Y so that face points toward the visitor. The back is opaque and unlettered by default, avoiding mirrored text. Pass `doubleSided: true` to add a correctly oriented face on the back for signs approached from either direction. For interactive signs set `sign.userData.isInteractable`, `name`, `description`, and `interactionType` on the returned group; the panel itself is non-colliding, while the post is collidable by default. Set `sign.userData.noCollision = true` if the whole sign should be decorative.

Each sign owns its own geometries, materials and canvas texture. MathWorld's scene teardown disposes them when a destination is unloaded. If using the factory elsewhere, traverse the removed group, dispose mesh geometries, each material's `map` and the materials themselves. Do not dispose a sign while it is still in the scene.
