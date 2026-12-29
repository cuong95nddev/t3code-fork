import * as Schema from "effect/Schema";

import {
  readLocalStorageValue,
  useLocalStorage,
  writeLocalStorageValue,
} from "~/hooks/useLocalStorage";

const KEY = "t3code-addons:thread-preview";

export const usePreviewShown = () => useLocalStorage(KEY, true, Schema.Boolean);
export const readPreviewShown = () => readLocalStorageValue(KEY, true, Schema.Boolean);
export const writePreviewShown = (shown: boolean) =>
  writeLocalStorageValue(KEY, shown, true, Schema.Boolean);
