/**
 * Where a house's account files live in the private "reports" bucket, next to
 * the PDF (<user_id>/<order_id>.pdf) and the package (src/lib/payments/package.ts).
 * No database column: the path follows from the order, like the package.
 *
 *   <user_id>/<order_id>-house.json          the dashboard (HouseBundle)
 *   <user_id>/<order_id>-whatif-model.json   the house's flood emulator (CHI validate.mjs --export)
 *   <user_id>/<order_id>-whatif-engine.js    FloodSim's emulator + cascade code (CHI page.mjs engineScript)
 *   <user_id>/<order_id>-playground.json     the home playground (src/lib/playground/types.ts)
 *   <user_id>/<order_id>-home.json           the home record's state (CHI home.json, src/lib/live/record.ts)
 *   <user_id>/<order_id>-nature.json       the nature profile (CHI tools/nature, src/lib/nature/types.ts)
 *   catalog/projects.json                    the project catalog (CHI configs/projects/catalog.json)
 *
 * The engine is a private file, not part of this public repo: FloodSim's code
 * reaches only the browser of a buyer who owns the house.
 */
export const HOUSE_SUFFIX = "-house.json";
export const WHATIF_MODEL_SUFFIX = "-whatif-model.json";
export const WHATIF_ENGINE_SUFFIX = "-whatif-engine.js";

export const housePath = (userId: string, orderId: string) => `${userId}/${orderId}${HOUSE_SUFFIX}`;
export const whatifModelPath = (userId: string, orderId: string) => `${userId}/${orderId}${WHATIF_MODEL_SUFFIX}`;
export const whatifEnginePath = (userId: string, orderId: string) => `${userId}/${orderId}${WHATIF_ENGINE_SUFFIX}`;
export const PLAYGROUND_SUFFIX = "-playground.json";
export const playgroundPath = (userId: string, orderId: string) => `${userId}/${orderId}${PLAYGROUND_SUFFIX}`;
export const HOME_SUFFIX = "-home.json";
export const homePath = (userId: string, orderId: string) => `${userId}/${orderId}${HOME_SUFFIX}`;
export const CATALOG_PATH = "catalog/projects.json";
export const NATURE_SUFFIX = "-nature.json";
export const naturePath = (userId: string, orderId: string) => `${userId}/${orderId}${NATURE_SUFFIX}`;
