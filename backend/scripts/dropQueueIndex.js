// Drops old indexes from the queueentries collection
// Useful for cleaning up after schema changes

const mongoose = require("mongoose");
require("dotenv").config();

const dropIndexes = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connected to MongoDB.");

    const collection = mongoose.connection.collection("queueentries");
    const indexes = await collection.indexes();
    const keepIndexes = new Set([
      "_id_",
      "user_1_event_1",
      "event_1_status_1_position_1",
    ]);

    const legacyIndexes = indexes.filter((index) => !keepIndexes.has(index.name));

    if (legacyIndexes.length === 0) {
      console.log("No legacy queueentries indexes found.");
      return;
    }

    for (const index of legacyIndexes) {
      await collection.dropIndex(index.name);
      console.log(`Dropped legacy index: ${index.name}`);
    }
     
  } catch (err) {
    console.error("Error:", err);
  } finally {
    await mongoose.disconnect();
  }
};

dropIndexes();
