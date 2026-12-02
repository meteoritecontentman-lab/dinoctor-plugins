// Shot Recipe plugin for Dinoctor.
//
// This is a plugin that runs in a sandboxed child process. It receives a `dino` API and can only do
// what its manifest permissions allow. Commands here call Dinoctor's own tools through `dino.call`.

export default async function activate(dino) {
  dino.log("Shot Recipe loaded.");

  return {
    commands: {
      async apply() {
        const project = await dino.call("get_project");
        const style = project?.style || "unknown";
        dino.log(`Style is "${style}". Applying a safe recipe…`);

        // These ids are valid for the voxel style (from the live library we inspected). A real plugin
        // would call dino.call("library", { category: "..." }) to choose ids dynamically.
        const recipe = {
          voxel: {
            place: "vx-desk",
            camera: "push-in",
            light: "warmdesk",
            preset: "real-gold",
            animation: "pop",
          },
        };

        const picked = recipe[style] || recipe.voxel;

        await dino.call("set_place", { preset: picked.place });
        await dino.call("set_camera", { move: picked.camera, strength: 60, wiggle: 0.5 });
        await dino.call("set_light", { preset: picked.light });
        await dino.call("set_text", {
          op: "add",
          words: "NOW WATCH",
          preset: picked.preset,
          action: picked.animation,
          x: 50,
          y: 18,
          size: 1.1,
        });

        return {
          ok: true,
          style,
          applied: picked,
          note: "Recipe applied to the current shot. Use look_at_shot in Dinoctor (or undo) to adjust.",
        };
      },
    },
  };
}
