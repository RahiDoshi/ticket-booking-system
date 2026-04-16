const mongoose = require("mongoose");
require("dotenv").config({ path: "./backend/.env" });

const dropIndexes = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connected to MongoDB.");
    
    // Drop all indexes on queueentries except _id
    await mongoose.connection.collection("queueentries").dropIndexes();
    console.log("Dropped old unique indexes from queueentries.");
    
    // Mongoose application on next boot will natively reconstruct the proper partial ones
    console.log("Done.");
  } catch (err) {
    console.error("Error:", err);
  } finally {
    await mongoose.disconnect();
  }
};

dropIndexes();
