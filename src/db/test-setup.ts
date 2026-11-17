import { afterEach } from "vitest";
import { closeTestDbs } from "./test-db";

afterEach(async () => {
  await closeTestDbs();
});
