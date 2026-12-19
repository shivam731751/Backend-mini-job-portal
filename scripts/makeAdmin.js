
require("dotenv").config();

const mongoose = require("mongoose");
const User = require("../models/User");

async function makeAdmin() {
    try {
        const email = process.argv[2];

        if (!email) {
            console.log("Please provide the registered email.");
            process.exit(1);
        }

        await mongoose.connect(process.env.MONGO_URI);

        const user = await User.findOneAndUpdate(
            { email: email.trim().toLowerCase() },
            { $set: { role: "admin" } },
            { new: true }
        );

        if (!user) {
            console.log("User not found. Register this account first.");
        } else {
            console.log(`${user.email} is now an Admin.`);
        }
    } catch (error) {
        console.error("Admin creation error:", error.message);
    } finally {
        await mongoose.disconnect();
    }
}

makeAdmin();
