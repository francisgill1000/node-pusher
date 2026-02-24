// server.js
import express from "express";
import cors from "cors";
import { v4 as uuidv4 } from "uuid";

const app = express();
app.use(cors());
app.use(express.json());

const PORT = 5000;

// Connected clients
// Each client: { id: uuid, clientId: string|number, res: Response }
let clients = [];

// SSE endpoint for clients (Next.js/browser)
app.get("/stream", (req, res) => {
    const clientId = req.query.clientId;

    if (clientId === "false") { // Handle case where clientId is passed as "false"
        return res.status(400).send("clientId query is required");
    }

    console.log(typeof clientId);

    if (!clientId) return res.status(400).send("clientId query is required");

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    const newClientId = uuidv4();
    const newClient = { id: newClientId, clientId, res };
    clients.push(newClient);
    console.log(`Client connected: ${newClientId} (Client: ${clientId})`);

    req.on("close", () => {
        clients = clients.filter(c => c.id !== newClientId);
        console.log(`Client disconnected: ${newClientId}`);
    });
});

// Laravel / API pushes notification
app.post("/notify", (req, res) => {
    const { clientId, type, message, timestamp } = req.body;
    if (!clientId) return res.status(400).json({ error: "clientId required" });

    const payload = { type, message, timestamp: timestamp || new Date().toISOString() };

    // Send only to clients of this clientId
    clients
        .filter(c => c.clientId == clientId)
        .forEach(c => {
            c.res.write(`data: ${JSON.stringify(payload)}\n\n`);
        });

    res.json({ success: true, sentTo: clients.filter(c => c.clientId == clientId).length });
});

app.listen(PORT, () => {
    console.log(`SSE server running on http://localhost:${PORT}`);
});