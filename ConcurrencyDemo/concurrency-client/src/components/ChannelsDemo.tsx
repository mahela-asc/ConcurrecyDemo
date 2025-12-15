import React, { useState, useEffect } from "react";

interface QueuedMessage {
  text: string;
  queuedAt: number;
}

const ChannelsDemo: React.FC = () => {
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<{
    processedCount: number;
    recentMessages: string[];
  }>({ processedCount: 0, recentMessages: [] });
  const [queue, setQueue] = useState<QueuedMessage[]>([]);
  const [logs, setLogs] = useState<string[]>([]);

  const log = (msg: string) =>
    setLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);

  const sendMessage = async () => {
    if (!message) return;
    const newMsg = { text: message, queuedAt: Date.now() };
    setQueue((prev) => [...prev, newMsg]);
    log(`📤 Queued: "${message}"`);

    await fetch("http://localhost:5293/api/concurrency/channel/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(message),
    });
    setMessage("");
  };

  const sendBulk = async (count: number) => {
    log(`📦 Sending ${count} messages in bulk...`);
    const newMessages: QueuedMessage[] = [];

    for (let i = 1; i <= count; i++) {
      const msg = `Bulk #${i}`;
      newMessages.push({ text: msg, queuedAt: Date.now() + i });
      fetch("http://localhost:5293/api/concurrency/channel/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(msg),
      });
    }

    setQueue((prev) => [...prev, ...newMessages]);
    log(`✅ ${count} messages queued. Watch them process one by one!`);
  };

  const fetchStatus = async () => {
    try {
      const res = await fetch(
        "http://localhost:5293/api/concurrency/channel/status"
      );
      const data = await res.json();

      // Remove processed messages from visual queue
      if (data.processedCount > status.processedCount) {
        const processed = data.processedCount - status.processedCount;
        setQueue((prev) => prev.slice(processed));
      }

      setStatus(data);
    } catch (err) {
      console.error(err);
    }
  };

  // Only poll when there are messages in the queue
  useEffect(() => {
    if (queue.length === 0) return;

    const interval = setInterval(fetchStatus, 500);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queue.length > 0]);

  const clearAll = () => {
    setLogs([]);
    setQueue([]);
    setStatus({ processedCount: 0, recentMessages: [] });
    setMessage("");
  };

  return (
    <div className="demo-card">
      <h2>📨 Channels (Producer/Consumer)</h2>
      <p>
        <strong>Key Concept:</strong> Channels decouple producers from
        consumers. Messages are queued and processed in order.
        <br />
        <em>
          Great for background processing, rate limiting, and building
          pipelines!
        </em>
      </p>

      <div
        style={{
          background: "rgba(0, 212, 255, 0.1)",
          border: "1px solid rgba(0, 212, 255, 0.3)",
          borderRadius: "8px",
          padding: "12px",
          marginBottom: "16px",
          fontSize: "13px",
        }}
      >
        <strong>How it works:</strong>
        <br />
        1. Producer writes messages to channel (instant, non-blocking)
        <br />
        2. Consumer reads and processes messages (takes 500ms each)
        <br />
        3. Backpressure: queue grows if producer is faster than consumer
      </div>

      <div className="input-group">
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Type a message..."
          onKeyDown={(e) => e.key === "Enter" && sendMessage()}
        />
        <button onClick={sendMessage} className="btn-primary">
          ✉️ Send
        </button>
        <button onClick={() => sendBulk(5)} className="btn-secondary">
          📦 Send 5
        </button>
        <button onClick={() => sendBulk(20)} className="btn-secondary">
          📦 Send 20
        </button>
        <button onClick={clearAll} className="btn-secondary">
          🗑️ Clear
        </button>
      </div>

      <div style={{ display: "flex", gap: "20px", marginBottom: "16px" }}>
        <div style={{ flex: 1 }}>
          <h4 style={{ margin: "8px 0", color: "#ffa502" }}>
            📥 Queue ({queue.length} waiting)
          </h4>
          <div
            style={{
              minHeight: "100px",
              maxHeight: "150px",
              overflowY: "auto",
              background: "rgba(255, 165, 2, 0.1)",
              border: "1px solid rgba(255, 165, 2, 0.3)",
              borderRadius: "8px",
              padding: "8px",
            }}
          >
            {queue.length === 0 && (
              <div style={{ color: "#666", fontSize: "12px" }}>
                Queue is empty
              </div>
            )}
            {queue.map((q, i) => (
              <div
                key={i}
                style={{
                  padding: "6px 10px",
                  margin: "4px 0",
                  background:
                    i === 0
                      ? "rgba(255, 165, 2, 0.3)"
                      : "rgba(255, 255, 255, 0.05)",
                  borderRadius: "4px",
                  fontSize: "12px",
                  animation: i === 0 ? "pulse 1s infinite" : "none",
                }}
              >
                {i === 0 && "⏳ "}
                {q.text}
              </div>
            ))}
          </div>
        </div>

        <div style={{ flex: 1 }}>
          <h4 style={{ margin: "8px 0", color: "#2ed573" }}>
            ✅ Processed ({status.processedCount} total)
          </h4>
          <div
            style={{
              minHeight: "100px",
              maxHeight: "150px",
              overflowY: "auto",
              background: "rgba(46, 213, 115, 0.1)",
              border: "1px solid rgba(46, 213, 115, 0.3)",
              borderRadius: "8px",
              padding: "8px",
            }}
          >
            {status.recentMessages.length === 0 && (
              <div style={{ color: "#666", fontSize: "12px" }}>
                No messages processed yet
              </div>
            )}
            {status.recentMessages
              .slice()
              .reverse()
              .map((msg, i) => (
                <div
                  key={i}
                  style={{
                    padding: "6px 10px",
                    margin: "4px 0",
                    background: "rgba(255, 255, 255, 0.05)",
                    borderRadius: "4px",
                    fontSize: "11px",
                  }}
                >
                  {msg}
                </div>
              ))}
          </div>
        </div>
      </div>

      <div className="log-box">
        {logs.length === 0 && (
          <div style={{ color: "#666" }}>Send a message to start...</div>
        )}
        {logs.map((l, i) => (
          <div key={i} className="log-entry">
            {l}
          </div>
        ))}
      </div>

      <style>{`
                @keyframes pulse {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0.5; }
                }
            `}</style>
    </div>
  );
};

export default ChannelsDemo;
