import { rm } from "node:fs/promises";
import path from "node:path";

// Import first: the local store then writes to a folder that only this test process uses.
const run = (process.env.STUDY_TEST_RUN = `${Date.now()}${process.pid}`);
export const removeSpace = () =>
  rm(path.join(".storage/study-demo", "test-" + run), { recursive: true, force: true });
