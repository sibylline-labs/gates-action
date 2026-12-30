/**
 * The architecture rules for this repository. It is a published CLI, library and composite action:
 * it deploys nothing, so it owns no domain object and no store.
 */
import { defineArchetype, defineEstate } from "@sibylline-labs/pragma";

export const Library = defineArchetype("Library", {
  summary: "A published package. It deploys nothing, so it owns no domain object and no store.",
  graph: { owns: "none" },
  overrides: { mode: "deny" },
});

export default defineEstate({ name: "gates-action", archetypes: [Library] });
