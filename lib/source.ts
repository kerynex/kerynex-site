import { loader } from "fumadocs-core/source";
import { docs } from "@/.source";
import { i18n } from "./fumadocs-i18n";

// File discovery can finish in any order. Keep tied search hits reproducible
// while the sidebar and adjacent pages use the order specified in meta.json.
const collection = docs.toFumadocsSource();
collection.files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));

export const source = loader(collection, {
  baseUrl: "/docs",
  i18n,
});
