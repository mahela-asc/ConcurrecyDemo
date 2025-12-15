import React, { useState } from "react";

interface RequestResult {
  type: "blocking" | "async";
  duration: number;
  threadInfo: string;
}

const BlockingDemo: React.FC = () => {
  const [logs, setLogs] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<RequestResult[]>([]);

  const log = (msg: string) =>
    setLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);

  const runSingleBlocking = async () => {
    setLoading(true);
    log("Starting Single Blocking Request...");
    try {
      const res = await fetch("http://localhost:5293/api/concurrency/blocking");
      const data = await res.json();
      log(`✅ ${data.message} in ${data.duration}ms`);
      log(`   Thread held: ${data.threadId} → ${data.threadIdAfter}`);
      log(`   💡 ${data.explanation}`);
    } catch (err) {
      log(`Error: ${err}`);
    } finally {
      setLoading(false);
    }
  };

  const runSingleAsync = async () => {
    setLoading(true);
    log("Starting Single Async Request...");
    try {
      const res = await fetch("http://localhost:5293/api/concurrency/async");
      const data = await res.json();
      log(`✅ ${data.message} in ${data.duration}ms`);
      log(
        `   Thread: ${data.threadIdBefore} → ${data.threadIdAfter} (Changed: ${
          data.threadChanged ? "YES! 🔄" : "No"
        })`
      );
      log(`   💡 ${data.explanation}`);
    } catch (err) {
      log(`Error: ${err}`);
    } finally {
      setLoading(false);
    }
  };

  const runMultipleBlocking = async (count: number) => {
    setLoading(true);
    setResults([]);
    log(`🚀 Starting ${count} BLOCKING requests simultaneously...`);

    try {
      const res = await fetch(
        `http://localhost:5293/api/concurrency/blocking-multiple/${count}`
      );
      const data = await res.json();

      log(`⏱️ Total time: ${data.duration}ms`);
      log(`🧵 Unique threads used: ${data.uniqueThreadsUsed}`);
      log(`💡 ${data.explanation}`);
      setResults((prev) => [
        ...prev,
        {
          type: "blocking",
          duration: data.duration,
          threadInfo: `${data.uniqueThreadsUsed} threads`,
        },
      ]);
    } catch (err) {
      log(`Error: ${err}`);
    } finally {
      setLoading(false);
    }
  };

  const runMultipleAsync = async (count: number) => {
    setLoading(true);
    log(`🚀 Starting ${count} ASYNC requests simultaneously...`);

    try {
      const res = await fetch(
        `http://localhost:5293/api/concurrency/async-multiple/${count}`
      );
      const data = await res.json();

      log(
        `⏱️ Total time: ${data.duration}ms (Expected: ~${data.expectedTime}ms)`
      );
      log(`🧵 Unique threads used: ${data.uniqueThreadsUsed}`);
      log(`💡 ${data.explanation}`);
      setResults((prev) => [
        ...prev,
        {
          type: "async",
          duration: data.duration,
          threadInfo: `${data.uniqueThreadsUsed} threads`,
        },
      ]);
    } catch (err) {
      log(`Error: ${err}`);
    } finally {
      setLoading(false);
    }
  };

  const runComparison = async () => {
    setResults([]);
    setLogs([]);
    log("📊 Running comparison: 20 Blocking vs 20 Async requests...");
    await runMultipleBlocking(20);
    await runMultipleAsync(20);
    log("📊 Compare the times above! Async should be MUCH faster.");
  };

  const clearAll = () => {
    setLogs([]);
    setResults([]);
  };

  return (
    <div className="demo-card">
      <h2>⏱️ Blocking vs Async</h2>
      <p>
        <strong>Key Concept:</strong> Blocking holds a thread hostage. Async
        releases it during I/O wait.
        <br />
        <em>
          Real-world impact: A web server with 100 threads can handle 100
          blocking requests OR 10,000+ async requests!
        </em>
      </p>

      <div style={{ marginBottom: "16px" }}>
        <h4 style={{ margin: "8px 0", color: "#00d4ff" }}>
          Single Request (See Thread IDs)
        </h4>
        <div className="button-group">
          <button
            onClick={runSingleBlocking}
            disabled={loading}
            className="btn-danger"
          >
            🔴 Single Blocking
          </button>
          <button
            onClick={runSingleAsync}
            disabled={loading}
            className="btn-success"
          >
            🟢 Single Async
          </button>
        </div>
      </div>

      <div style={{ marginBottom: "16px" }}>
        <h4 style={{ margin: "8px 0", color: "#00d4ff" }}>
          Multiple Requests (See Scalability)
        </h4>
        <div className="button-group">
          <button
            onClick={() => runMultipleBlocking(10)}
            disabled={loading}
            className="btn-danger"
          >
            🔴 10 Blocking
          </button>
          <button
            onClick={() => runMultipleAsync(10)}
            disabled={loading}
            className="btn-success"
          >
            🟢 10 Async
          </button>
          <button
            onClick={runComparison}
            disabled={loading}
            className="btn-primary"
          >
            📊 Compare 20 vs 20
          </button>
          <button
            onClick={clearAll}
            disabled={loading}
            className="btn-secondary"
          >
            🗑️ Clear
          </button>
          {loading && <span className="loading-spinner"></span>}
        </div>
      </div>

      {results.length > 0 && (
        <div style={{ display: "flex", gap: "20px", marginBottom: "16px" }}>
          {results.map((r, i) => (
            <div
              key={i}
              style={{
                flex: 1,
                padding: "16px",
                borderRadius: "8px",
                background:
                  r.type === "blocking"
                    ? "rgba(255, 71, 87, 0.2)"
                    : "rgba(46, 213, 115, 0.2)",
                border: `1px solid ${
                  r.type === "blocking" ? "#ff4757" : "#2ed573"
                }`,
              }}
            >
              <div style={{ fontSize: "24px", fontWeight: "bold" }}>
                {r.duration}ms
              </div>
              <div style={{ fontSize: "12px", opacity: 0.8 }}>
                {r.type.toUpperCase()}
              </div>
              <div style={{ fontSize: "12px" }}>{r.threadInfo}</div>
            </div>
          ))}
        </div>
      )}

      <div className="log-box">
        {logs.length === 0 && (
          <div style={{ color: "#666" }}>Click a button to start...</div>
        )}
        {logs.map((l, i) => (
          <div key={i} className="log-entry">
            {l}
          </div>
        ))}
      </div>
    </div>
  );
};

export default BlockingDemo;
