const mongoose = require("mongoose");

const connect = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("🟢 Mongo connected");
  } catch (err) {
    console.error("🔴 Mongo error, retrying...", err.message);
    setTimeout(connect, 5000);
  }
};

connect();
module.exports = mongoose;
