// Seeds the database with sample events for dev and testing
// Wipes existing events before inserting new ones

require("dotenv").config();
const mongoose = require("mongoose");
const Event = require("../models/Event");
const User = require("../models/User");

mongoose
  .connect(process.env.MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => console.log("MongoDB Connected for Seeder"))
  .catch((err) => {
    console.error("MongoDB connection error:", err);
    process.exit(1);
  });

const seedEvents = async () => {
  try {
    console.log("Clearing existing events...");
    await Event.deleteMany({});

    // Find an admin user to act as the creator, or fallback to any user
    let admin = await User.findOne({ role: "admin" });
    if (!admin) {
      admin = await User.findOne({});
    }
    
    const creatorId = admin ? admin._id : new mongoose.Types.ObjectId();

    console.log("Inserting sample events...");

    const sampleEvents = [
      {
        title: "Coldplay: Music of the Spheres World Tour",
        description: "A massive stadium concert experience featuring their greatest hits.",
        venue: "Wembley Stadium",
        date: new Date(new Date().getTime() + 7 * 24 * 60 * 60 * 1000),
        totalSeats: 300,
        availableSeats: 300,
        isActive: true,
        queueEnabled: true,
        createdBy: creatorId,
        seatTiers: [
          { name: "VIP", price: 250, total: 50, available: 50 },
          { name: "General Admission", price: 100, total: 250, available: 250 }
        ]
      },
      {
        title: "Hamilton: The Musical",
        description: "The award-winning Broadway phenomenon.",
        venue: "Richard Rodgers Theatre",
        date: new Date(new Date().getTime() + 14 * 24 * 60 * 60 * 1000),
        totalSeats: 50,
        availableSeats: 50,
        isActive: true,
        queueEnabled: true,
        createdBy: creatorId,
        seatTiers: [
          { name: "Orchestra", price: 300, total: 20, available: 20 },
          { name: "Mezzanine", price: 150, total: 30, available: 30 }
        ]
      },
      {
        title: "Tech Conference 2026",
        description: "Annual gathering of developers and tech enthusiasts.",
        venue: "Moscone Center",
        date: new Date(new Date().getTime() + 30 * 24 * 60 * 60 * 1000),
        totalSeats: 500,
        availableSeats: 500,
        isActive: true,
        queueEnabled: false,
        createdBy: creatorId,
        seatTiers: [
          { name: "Early Bird", price: 50, total: 100, available: 100 },
          { name: "Standard", price: 75, total: 400, available: 400 }
        ]
      }
    ];

    const inserted = await Event.insertMany(sampleEvents);
    console.log(`Successfully inserted ${inserted.length} events!`);
    
    mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error("Error seeding events:", error);
    mongoose.connection.close();
    process.exit(1);
  }
};

seedEvents();
