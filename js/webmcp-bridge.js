// Progressive WebMCP registration (navigator.modelContext) for external browser AI agents.
// Exposes the same validated site actions registered in site-actions.js, while routing
// irreversible operations through the visitor confirmation callback.

import { registerActions } from "../site-actions.js";

export function registerWebMcpTools(confirmCallback) {
  if (typeof navigator === "undefined" || !navigator.modelContext) {
    return { available: false, count: 0 };
  }
  const mc = navigator.modelContext;
  if (typeof mc.registerTool !== "function") {
    return { available: false, count: 0 };
  }

  const defs = [];
  registerActions({
    register(def) {
      defs.push(def);
    },
  });

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  let registered = 0;
  for (const def of defs) {
    try {
      mc.registerTool({
        name: `saffron_hearth_${def.name}`,
        description: def.description,
        inputSchema: def.inputSchema,
        annotations: {
          readOnlyHint: def.effect === "read",
          destructiveHint: def.effect === "irreversible",
        },
        async execute(args) {
          if (def.effect === "irreversible") {
            if (typeof confirmCallback !== "function") {
              return {
                ok: false,
                reason: "Visitor confirmation dialog is required before running irreversible actions.",
              };
            }
            const approved = await confirmCallback([
              {
                action: def.name,
                description: def.description,
                origin,
                effect: def.effect,
                arguments: args || {},
              },
            ]);
            if (!approved) {
              return { ok: false, status: "cancelled", reason: "Visitor declined confirmation." };
            }
          }
          return def.execute(args || {});
        },
      });
      registered += 1;
    } catch (error) {
      console.warn(`WebMCP tool registration skipped for ${def.name}:`, error);
    }
  }
  return { available: true, count: registered };
}
