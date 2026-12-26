import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import path from "node:path";
import { refreshDemo } from "../lib/study/demo-catalog";

// Import first: the local store then writes to a folder that only this test process uses.
const run = (process.env.STUDY_TEST_RUN = `${Date.now()}${process.pid}`);
export const removeSpace = () =>
  rm(path.join(".storage/study-demo", "test-" + run), { recursive: true, force: true });
// A fresh checkout has no demo catalogue yet. One that is already there is left alone.
if (!existsSync(".storage/study-demo/catalog.json"))
  refreshDemo(process.env.STUDY_CONTENT_ROOT || "../kowledge-base");
