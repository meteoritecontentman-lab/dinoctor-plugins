// Cinema First Pack — a demo-worthy first plugin for Dinoctor.
//
// What it does (one command): makes the current shot look “directed” fast.
// - Picks a strong camera move (prefers push-in / orbit-style beats when available)
// - Sets a moody light preset if present
// - Adds a bold title text card
//
// Notes:
// - Library ids vary by style; we try a few safe choices and fall back.
// - This uses only the permissioned dino API (project:read, project:write).

const pickFirst = (list, candidates) => candidates.find((c) => list.includes(c)) || null;

export default async function activate(dino) {
  dino.log("Cinema First Pack loaded.");

  return {
    commands: {
      async "make-opening-shot"(args = {}) {
        const title = String(args.title || "WATCH THIS").slice(0, 40) || "WATCH THIS";

        const project = await dino.project.get();
        const style = project?.style || "unknown";
        dino.log(`Project style: ${style}`);

        // Pull a small slice of the library to choose valid ids for this style.
        let cameras = [];
        let lights = [];
        let textPresets = [];
        let textAnims = [];

        try {
          const libC = await dino.call("library", { category: "cameras", limit: 200 });
          cameras = (libC?.cameras || []).map((c) => c.id);
        } catch (e) {
          dino.log(`Could not read cameras: ${e.message}`);
        }
        try {
          const libL = await dino.call("library", { category: "lights", limit: 200 });
          lights = (libL?.lights || []).map((l) => l.id);
        } catch (e) {
          dino.log(`Could not read lights: ${e.message}`);
        }
        try {
          const libT = await dino.call("library", { category: "text_presets", limit: 200 });
          textPresets = (libT?.text_presets || []).map((t) => t.id);
        } catch (e) {
          dino.log(`Could not read text_presets: ${e.message}`);
        }
        try {
          const libA = await dino.call("library", { category: "text_animations", limit: 200 });
          textAnims = (libA?.text_animations || []).map((a) => a.id);
        } catch (e) {
          dino.log(`Could not read text_animations: ${e.message}`);
        }

        const camera = pickFirst(cameras, ["push-in", "crash-zoom", "dolly-zoom", "orbit", "low-angle", "handheld", "static"]) || cameras[0] || null;
        const light = pickFirst(lights, ["noir", "horror", "cyberpunk", "golden", "sunset", "studio", "warmdesk", "day"]) || lights[0] || null;
        const preset = pickFirst(textPresets, ["real-gold", "real-clay", "block3d", "chrome", "neon", "arcade", "mono"]) || textPresets[0] || null;
        const anim = pickFirst(textAnims, ["slam", "pop", "rise", "fade", "type"]) || textAnims[0] || null;

        const applied = { camera, light, textPreset: preset, textAnimation: anim };

        if (camera) {
          await dino.call("set_camera", { move: camera, strength: 70, wiggle: camera === "handheld" ? 1.2 : 0.6 });
        }
        if (light) {
          await dino.call("set_light", { preset: light });
        }
        if (preset) {
          await dino.call("set_text", {
            op: "add",
            words: title,
            preset,
            action: anim || undefined,
            x: 50,
            y: 18,
            size: 1.2,
          });
        }

        return {
          ok: true,
          style,
          applied,
          message:
            "Opening shot upgraded. Tip: run it again with a different title, or use `add-hook-text` for a second line.",
        };
      },

      async "add-hook-text"(args = {}) {
        const words = String(args.words || "YOU WON’T BELIEVE THIS").slice(0, 60);
        const project = await dino.project.get();
        const style = project?.style || "unknown";

        let textPresets = [];
        let textAnims = [];
        try {
          const libT = await dino.call("library", { category: "text_presets", limit: 200 });
          textPresets = (libT?.text_presets || []).map((t) => t.id);
        } catch {}
        try {
          const libA = await dino.call("library", { category: "text_animations", limit: 200 });
          textAnims = (libA?.text_animations || []).map((a) => a.id);
        } catch {}

        const preset = pickFirst(textPresets, ["real-gold", "block3d", "chrome", "mono", "arcade"]) || textPresets[0] || null;
        const anim = pickFirst(textAnims, ["pop", "slam", "rise", "fade"]) || textAnims[0] || null;

        if (!preset) {
          return { ok: false, error: "No text presets found for this style.", style };
        }

        await dino.call("set_text", {
          op: "add",
          words,
          preset,
          action: anim || undefined,
          x: 50,
          y: 82,
          size: 0.95,
        });

        return { ok: true, style, added: { words, preset, action: anim } };
      },
    },
  };
}
