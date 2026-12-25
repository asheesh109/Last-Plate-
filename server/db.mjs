import mongoose from "mongoose";
const client = new mongoose.mongo.MongoClient(
  "mongodb://127.0.0.1:27028/?directConnection=true",
  { serverSelectionTimeoutMS: 10000 },
);
try {
  const admin = client.db("admin");
  try {
    await admin.command({
      replSetInitiate: {
        _id: "rs0",
        members: [{ _id: 0, host: "127.0.0.1:27028" }],
      },
    });
  } catch (e) {
    if (e.code !== 23) throw e;
  }
  for (let i = 0; i < 60; i++) {
    if ((await admin.command({ hello: 1 })).isWritablePrimary) {
      console.log("Primary ready");
      break;
    }
    if (i === 59) throw Error("No primary");
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
} finally {
  await client.close();
}
