import mongoose from "mongoose";
import { connect } from "./models.js";
import { app, log } from "./app.js";
import { env } from "./config.js";
try {
  await connect(env.MONGO_URI);
  const server = app.listen(env.PORT, "127.0.0.1", () =>
    log.info({ port: env.PORT }, "Listening"),
  );
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, () => {
      server.close(async () => {
        await mongoose.disconnect();
      });
    });
} catch {
  log.fatal(
    "Database startup failed. Check replica set and connection settings.",
  );
  process.exit(1);
}
