import express from "express";
import "dotenv/config";
import { MongoClient, ObjectId } from "mongodb";
import cors from "cors";

const app = express();

app.use(cors());
app.use(express.json());

const port = process.env.PORT || 8000;

const client = new MongoClient(process.env.MONGODB_URI);

let eventsCollection;
let joinedEventsCollection;

// Database connection function
async function connectToMongoDB() {
  try {
    if (!eventsCollection) {
      await client.connect();

      console.log("You successfully connected to MongoDB!");

      const db = client.db("socialDevelopmentEvents");

      eventsCollection = db.collection("events");
      joinedEventsCollection = db.collection("joinedEvents");
    }

    return eventsCollection;
  } catch (err) {
    console.error("MongoDB Connection Error:", err);
    throw err;
  }
}

// Middleware: Ensure database is connected before every request
app.use(async (req, res, next) => {
  try {
    await connectToMongoDB();
    next();
  } catch (error) {
    res.status(500).json({
      error: "Database connection failed",
    });
  }
});

// Test route
app.get("/", (req, res) => {
  res.send("Social Development Events Server is Running!");
});



// Create Event API
app.post("/events", async (req, res) => {
  try {
    const {
      title,
      description,
      eventType,
      thumbnail,
      location,
      eventDate,
      creatorEmail,
    } = req.body;

    // Check required fields
    if (
      !title ||
      !description ||
      !eventType ||
      !thumbnail ||
      !location ||
      !eventDate ||
      !creatorEmail
    ) {
      return res.status(400).send({
        success: false,
        message: "All fields are required!",
      });
    }

    // Check whether event date is valid
    const selectedDate = new Date(eventDate);

    if (isNaN(selectedDate.getTime())) {
      return res.status(400).send({
        success: false,
        message: "Invalid event date!",
      });
    }

    // Event must be in the future
    if (selectedDate <= new Date()) {
      return res.status(400).send({
        success: false,
        message: "Event date must be in the future!",
      });
    }

    const newEvent = {
      title,
      description,
      eventType,
      thumbnail,
      location,
      eventDate: selectedDate,
      creatorEmail,
      createdAt: new Date(),
    };

    const result = await eventsCollection.insertOne(newEvent);

    res.status(201).send({
      success: true,
      message: "Event created successfully!",
      result,
    });

  } catch (error) {
    console.error("Create Event Error:", error);

    res.status(500).send({
      success: false,
      message: "Something went wrong!",
    });
  }
});


// Get All Upcoming Events
app.get("/events", async (req, res) => {
  try {
    const currentDate = new Date();

    const events = await eventsCollection
      .find({
        eventDate: { $gte: currentDate },
      })
      .sort({ eventDate: 1 })
      .toArray();

    res.status(200).send({
      success: true,
      message: "Upcoming events fetched successfully!",
      events,
    });
  } catch (error) {
    console.error("Get Events Error:", error);

    res.status(500).send({
      success: false,
      message: "Failed to fetch events!",
    });
  }
});


// Get Recent 6 Upcoming Events
app.get("/events/recent", async (req, res) => {
  try {
    const currentDate = new Date();

    const events = await eventsCollection
      .find({
        eventDate: { $gte: currentDate },
      })
      .sort({ eventDate: 1 })
      .limit(6)
      .toArray();

    res.status(200).send({
      success: true,
      message: "Recent events fetched successfully!",
      events,
    });
  } catch (error) {
    console.error("Get Recent Events Error:", error);

    res.status(500).send({
      success: false,
      message: "Failed to fetch recent events!",
    });
  }
});



// Get Single Event
app.get("/events/:id", async (req, res) => {
  try {
    const { id } = req.params;

    // Validate MongoDB ObjectId
    if (!ObjectId.isValid(id)) {
      return res.status(400).send({
        success: false,
        message: "Invalid event ID!",
      });
    }

    // Find event by ID
    const event = await eventsCollection.findOne({
      _id: new ObjectId(id),
    });

    // Check if event exists
    if (!event) {
      return res.status(404).send({
        success: false,
        message: "Event not found!",
      });
    }

    res.status(200).send({
      success: true,
      message: "Event fetched successfully!",
      event,
    });

  } catch (error) {
    console.error("Get Single Event Error:", error);

    res.status(500).send({
      success: false,
      message: "Failed to fetch event!",
    });
  }
});



// Update Event
app.patch("/events/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { creatorEmail } = req.body;

    // Validate MongoDB ObjectId
    if (!ObjectId.isValid(id)) {
      return res.status(400).send({
        success: false,
        message: "Invalid event ID!",
      });
    }

    // Find existing event
    const existingEvent = await eventsCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!existingEvent) {
      return res.status(404).send({
        success: false,
        message: "Event not found!",
      });
    }

    // Temporary ownership check (JWT will replace this)
    if (!creatorEmail || existingEvent.creatorEmail !== creatorEmail) {
      return res.status(403).send({
        success: false,
        message: "You can only update your own event!",
      });
    }

    // Allowed fields for update
    const {
      title,
      description,
      eventType,
      thumbnail,
      location,
      eventDate,
    } = req.body;

    const updateData = {};

    if (title !== undefined) updateData.title = title;
    if (description !== undefined) updateData.description = description;
    if (eventType !== undefined) updateData.eventType = eventType;
    if (thumbnail !== undefined) updateData.thumbnail = thumbnail;
    if (location !== undefined) updateData.location = location;

    if (eventDate !== undefined) {
      const selectedDate = new Date(eventDate);

      if (isNaN(selectedDate.getTime()) || selectedDate <= new Date()) {
        return res.status(400).send({
          success: false,
          message: "Please select a valid future event date!",
        });
      }

      updateData.eventDate = selectedDate;
    }

    if (Object.keys(updateData).length === 0) {
      return res.status(400).send({
        success: false,
        message: "No update data provided!",
      });
    }

    // Update event in MongoDB
    const result = await eventsCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: updateData }
    );

    res.status(200).send({
      success: true,
      message: "Event updated successfully!",
      result,
    });

  } catch (error) {
    console.error("Update Event Error:", error);

    res.status(500).send({
      success: false,
      message: "Failed to update event!",
    });
  }
});



// Delete Event
app.delete("/events/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { creatorEmail } = req.body;

    // Validate MongoDB ObjectId
    if (!ObjectId.isValid(id)) {
      return res.status(400).send({
        success: false,
        message: "Invalid event ID!",
      });
    }

    // Find existing event
    const existingEvent = await eventsCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!existingEvent) {
      return res.status(404).send({
        success: false,
        message: "Event not found!",
      });
    }

    // Temporary ownership check (JWT will replace this)
    if (!creatorEmail || existingEvent.creatorEmail !== creatorEmail) {
      return res.status(403).send({
        success: false,
        message: "You can only delete your own event!",
      });
    }

    // Delete event
    const result = await eventsCollection.deleteOne({
      _id: new ObjectId(id),
      creatorEmail: creatorEmail,
    });

    if (result.deletedCount === 0) {
      return res.status(404).send({
        success: false,
        message: "Event could not be deleted!",
      });
    }

    res.status(200).send({
      success: true,
      message: "Event deleted successfully!",
      result,
    });

  } catch (error) {
    console.error("Delete Event Error:", error);

    res.status(500).send({
      success: false,
      message: "Failed to delete event!",
    });
  }
});



// Join Event
app.post("/events/:id/join", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, photoURL } = req.body;

    // Validate event ID
    if (!ObjectId.isValid(id)) {
      return res.status(400).send({
        success: false,
        message: "Invalid event ID!",
      });
    }

    // Validate user information
    if (!name || !email) {
      return res.status(400).send({
        success: false,
        message: "User information is required!",
      });
    }

    // Find the event
    const event = await eventsCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!event) {
      return res.status(404).send({
        success: false,
        message: "Event not found!",
      });
    }

    // Check event date
    if (new Date(event.eventDate) <= new Date()) {
      return res.status(400).send({
        success: false,
        message: "This event has already passed!",
      });
    }

    // Check whether user already joined
    const alreadyJoined = await joinedEventsCollection.findOne({
      eventId: new ObjectId(id),
      "user.email": email,
    });

    if (alreadyJoined) {
      return res.status(409).send({
        success: false,
        message: "You have already joined this event!",
      });
    }

    // Prepare joined event data
    const joinedEvent = {
      eventId: new ObjectId(id),

      event: {
        title: event.title,
        description: event.description,
        eventType: event.eventType,
        thumbnail: event.thumbnail,
        location: event.location,
        eventDate: event.eventDate,
      },

      user: {
        name,
        email,
        photoURL: photoURL || "",
      },

      joinedAt: new Date(),
    };

    // Insert joined event into database
    const result = await joinedEventsCollection.insertOne(joinedEvent);

    res.status(201).send({
      success: true,
      message: "You have successfully joined the event!",
      result,
    });

  } catch (error) {
    console.error("Join Event Error:", error);

    res.status(500).send({
      success: false,
      message: "Failed to join event!",
    });
  }
});



// Get Joined Events
app.get("/joined-events", async (req, res) => {
  try {
    const { email } = req.query;

    // Check email
    if (!email) {
      return res.status(400).send({
        success: false,
        message: "User email is required!",
      });
    }

    // Find joined events of the user
    const joinedEvents = await joinedEventsCollection
      .find({
        "user.email": email,
      })
      .sort({ "event.eventDate": 1 })
      .toArray();

    res.status(200).send({
      success: true,
      message: "Joined events fetched successfully!",
      joinedEvents,
    });

  } catch (error) {
    console.error("Get Joined Events Error:", error);

    res.status(500).send({
      success: false,
      message: "Failed to fetch joined events!",
    });
  }
});



// Get My Created Events
app.get("/my-events", async (req, res) => {
  try {
    const { email } = req.query;

    // Check email
    if (!email) {
      return res.status(400).send({
        success: false,
        message: "User email is required!",
      });
    }

    // Find events created by this user
    const myEvents = await eventsCollection
      .find({
        creatorEmail: email,
      })
      .sort({ createdAt: -1 })
      .toArray();

    res.status(200).send({
      success: true,
      message: "Your events fetched successfully!",
      myEvents,
    });

  } catch (error) {
    console.error("Get My Events Error:", error);

    res.status(500).send({
      success: false,
      message: "Failed to fetch your events!",
    });
  }
});






// ---------------- Vercel Deployment ----------------

// Local machine: app.listen()
// Vercel production: export app

if (process.env.NODE_ENV !== "production") {
  app.listen(port, () => {
    console.log(`Our server is running on port ${port}`);
  });
}

export default app;
