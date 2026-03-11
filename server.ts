import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import db from "./db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  app.use(express.json());
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  const PORT = 3000;

  // Socket.io for WebRTC Signaling
  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    socket.on("join-room", (roomId, userId) => {
      socket.join(roomId);
      socket.to(roomId).emit("user-connected", userId);
      console.log(`User ${userId} joined room ${roomId}`);

      socket.on("disconnect", () => {
        socket.to(roomId).emit("user-disconnected", userId);
        console.log(`User ${userId} disconnected`);
      });
    });

    socket.on("signal", (data) => {
      io.to(data.to).emit("signal", {
        from: socket.id,
        signal: data.signal
      });
    });

    // Real-time transcript sync
    socket.on("transcript-update", (data) => {
      socket.to(data.roomId).emit("transcript-received", data);
    });
  });

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Meeting Storage
  app.post("/api/meetings", (req, res) => {
    const { id, title, date, duration, status, summary, sentiment, transcript, actionItems } = req.body;
    
    try {
      const insertMeeting = db.prepare(`
        INSERT OR REPLACE INTO meetings (id, title, date, duration, status, summary, sentiment, raw_transcript)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      
      const rawTranscript = JSON.stringify(transcript);
      insertMeeting.run(id, title, date, duration, status, summary, sentiment, rawTranscript);

      if (transcript && transcript.length > 0) {
        const deleteEntries = db.prepare('DELETE FROM transcript_entries WHERE meeting_id = ?');
        deleteEntries.run(id);
        
        const insertEntry = db.prepare(`
          INSERT INTO transcript_entries (id, meeting_id, speaker, text, timestamp, importance)
          VALUES (?, ?, ?, ?, ?, ?)
        `);
        
        const transaction = db.transaction((entries) => {
          for (const entry of entries) {
            insertEntry.run(entry.id || Math.random().toString(36).substr(2, 9), id, entry.speaker, entry.text, entry.timestamp, entry.importance || 'low');
          }
        });
        transaction(transcript);
      }

      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to store meeting" });
    }
  });

  app.get("/api/meetings/:id", (req, res) => {
    try {
      const meeting = db.prepare('SELECT * FROM meetings WHERE id = ?').get(req.params.id);
      if (!meeting) return res.status(404).json({ error: "Meeting not found" });
      
      const transcript = db.prepare('SELECT * FROM transcript_entries WHERE meeting_id = ?').all(req.params.id);
      const actionItems = db.prepare('SELECT * FROM action_items WHERE meeting_id = ?').all(req.params.id);
      
      res.json({ ...meeting, transcript, actionItems });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to retrieve meeting" });
    }
  });

  // Bot Queue Endpoint
  app.get("/api/bot/queue", (req, res) => {
    try {
      const queue = db.prepare("SELECT * FROM meetings WHERE status = 'processing' OR status = 'scheduled' ORDER BY date DESC").all();
      res.json(queue);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to retrieve bot queue" });
    }
  });

  // Bot Simulation Endpoint
  app.post("/api/bot/invite", (req, res) => {
    const { meetingUrl, platform } = req.body;
    console.log(`Bot invited to ${platform} meeting: ${meetingUrl}`);
    
    // Simulate bot joining and processing
    const botId = `bot_${Math.random().toString(36).substr(2, 9)}`;
    res.json({ 
      success: true, 
      botId, 
      message: `MeetSense Bot is joining the ${platform} meeting at ${meetingUrl}. Transcript will be available shortly.`
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
