export { companionsAdapter, COMPANIONS_ENABLED } from "@/modules/companions/adapter";
export type {
  Companion,
  CompanionArchetype,
  CompanionContext,
  CompanionExchange,
  CompanionsAdapter,
} from "@/modules/companions/integration";
export { MYTHIC_INTEGRATION_MANIFEST } from "@/modules/companions/integration";
export {
  getActiveEntities,
  type RegisteredEntity,
} from "@/modules/companions/registry/entities.functions";
export {
  personas,
  personaBySlug,
  portraitByKey,
  type Persona,
} from "@/modules/companions/registry/personas";
export { GalleryBanter } from "@/modules/companions/components/GalleryBanter";
export { BanterControls } from "@/modules/companions/components/BanterControls";
export { PersonaChat } from "@/modules/companions/components/PersonaChat";
export { PortraitFrame } from "@/modules/companions/components/PortraitFrame";
