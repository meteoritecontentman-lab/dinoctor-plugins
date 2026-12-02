// Shot Checker plugin: a read-only command that inspects the current shot.

export default async function activate(dino) {
  dino.log("Shot Checker loaded.");

  return {
    commands: {
      async check() {
        const shotData = await dino.call("get_shot", {});
        const shot = shotData?.value || shotData?.shot || shotData;
        const issues = [];
        const warnings = [];

        const seconds = Number(shot?.seconds ?? 0);
        if (seconds <= 0) issues.push("Shot length is missing or zero.");
        if (seconds > 0 && seconds < 2) warnings.push(`Shot is very short (${seconds}s). Consider 2-6s for reels.`);
        if (seconds > 30) warnings.push(`Shot is long (${seconds}s). Consider splitting into beats.`);

        const cast = shot?.cast || [];
        if (!cast.length) issues.push("No cast: the shot has no characters/objects. Add with set_cast.");

        const texts = shot?.texts || [];
        if (!texts.length) warnings.push("No on-screen text. Consider a hook or a key line.");

        const actions = shot?.actions || [];
        if (cast.length && !actions.length) warnings.push("Cast is present but has no actions/emotions. A static shot feels flat.");

        const camera = shot?.camera || "unknown";
        if (camera === "static-medium") warnings.push('Camera is "static-medium". A small camera move can feel more directed.');

        const transition = shot?.transition || "cut";
        if (transition !== "cut" && transition !== "none") warnings.push(`Transition is "${transition}" (not a cut). Use sparingly.`);

        return {
          ok: true,
          shotId: shot?.id,
          seconds,
          camera,
          transition,
          counts: { cast: cast.length, texts: texts.length, actions: actions.length },
          issues,
          warnings,
          summary: issues.length ? `${issues.length} issue(s), ${warnings.length} warning(s).` : warnings.length ? `${warnings.length} warning(s).` : "Looks fine.",
        };
      },
    },
  };
}
