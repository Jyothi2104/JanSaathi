const { MongoClient } = require("mongodb");
require("dotenv").config();

let client;
let db;

async function ensurePartialUniqueIndex(collection, fieldName, indexName) {
    const indexes = await collection.indexes().catch(() => []);
    const existing = indexes.find((idx) => idx.name === indexName);

    if (existing && !existing.partialFilterExpression) {
        await collection.dropIndex(indexName);
    }

    await collection.createIndex(
        { [fieldName]: 1 },
        {
            name: indexName,
            unique: true,
            partialFilterExpression: { [fieldName]: { $type: "string" } }
        }
    );
}

async function connectDB() {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
        console.error("MONGODB_URI is not set in environment variables.");
        process.exit(1);
    }

    try {
        client = new MongoClient(uri);
        await client.connect();

        db = client.db(process.env.MONGODB_DB_NAME || "JanSaathi");

        const complaintsCol = db.collection("complaints");
        const usersCol = db.collection("users");
        const officersCol = db.collection("officers");

        await Promise.all([
            ensurePartialUniqueIndex(complaintsCol, "trackingCode", "trackingCode_1"),
            complaintsCol.createIndex({ citizenId: 1, createdAt: -1 }),
            complaintsCol.createIndex({ status: 1, category: 1, urgency: 1, createdAt: -1 }),
            ensurePartialUniqueIndex(usersCol, "email", "email_1"),
            ensurePartialUniqueIndex(usersCol, "phone", "phone_1"),
            ensurePartialUniqueIndex(officersCol, "email", "email_1"),
            ensurePartialUniqueIndex(officersCol, "employeeId", "employeeId_1")
        ]);

        console.log("MongoDB connected successfully!");
    } catch (error) {
        console.error("MongoDB connection failed:", error.message);
        process.exit(1);
    }
}

function getDB() {
    if (!db) {
        throw new Error("Database not initialized. Call connectDB() first.");
    }
    return db;
}

async function closeDB() {
    if (client) {
        await client.close();
        db = undefined;
    }
}

module.exports = {
    connectDB,
    getDB,
    closeDB
};
