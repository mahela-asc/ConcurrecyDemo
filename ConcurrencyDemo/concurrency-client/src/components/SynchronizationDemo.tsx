import React, { useState } from "react";

interface RaceResult {
  run: number;
  expected: number;
  actual: number;
  lost: number;
}

const SynchronizationDemo: React.FC = () => {
  const [logs, setLogs] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [raceResults, setRaceResults] = useState<RaceResult[]>([]);
  const [safeResults, setSafeResults] = useState<RaceResult[]>([]);
  const [lockResults, setLockResults] = useState<RaceResult[]>([]);

  const log = (msg: string) =>
    setLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);

  const runRaceCondition = async () => {
    setLoading(true);
    setRaceResults([]);
    log("🏎️ Running 5 iterations WITHOUT synchronization...");

    try {
      const res = await fetch(
        "http://localhost:5293/api/concurrency/race-condition"
      );
      const data = await res.json();
      setRaceResults(data.results);
      const totalLost = data.results.reduce(
        (sum: number, r: RaceResult) => sum + r.lost,
        0
      );
      log(`❌ Total lost increments: ${totalLost} across 5 runs!`);
      log(`💡 ${data.explanation}`);
    } catch (err) {
      log(`Error: ${err}`);
    } finally {
      setLoading(false);
    }
  };

  const runInterlocked = async () => {
    setLoading(true);
    setSafeResults([]);
    log("🔒 Running 5 iterations WITH Interlocked...");

    try {
      const res = await fetch(
        "http://localhost:5293/api/concurrency/thread-safe"
      );
      const data = await res.json();
      setSafeResults(data.results);
      const totalLost = data.results.reduce(
        (sum: number, r: RaceResult) => sum + r.lost,
        0
      );
      log(`✅ Total lost increments: ${totalLost} (should be 0!)`);
      log(`💡 ${data.explanation}`);
    } catch (err) {
      log(`Error: ${err}`);
    } finally {
      setLoading(false);
    }
  };

  const runLock = async () => {
    setLoading(true);
    setLockResults([]);
    log("🔐 Running 5 iterations WITH lock...");

    try {
      const res = await fetch(
        "http://localhost:5293/api/concurrency/lock-demo"
      );
      const data = await res.json();
      setLockResults(data.results);
      const totalLost = data.results.reduce(
        (sum: number, r: RaceResult) => sum + r.lost,
        0
      );
      log(`✅ Total lost increments: ${totalLost} (should be 0!)`);
      log(`💡 ${data.explanation}`);
    } catch (err) {
      log(`Error: ${err}`);
    } finally {
      setLoading(false);
    }
  };

  const clearAll = () => {
    setLogs([]);
    setRaceResults([]);
    setSafeResults([]);
    setLockResults([]);
  };

  const renderResults = (
    results: RaceResult[],
    label: string,
    isUnsafe: boolean
  ) => {
    if (results.length === 0) return null;

    return (
      <div style={{ marginBottom: "16px" }}>
        <h4
          style={{ margin: "8px 0", color: isUnsafe ? "#ff4757" : "#2ed573" }}
        >
          {label}
        </h4>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          {results.map((r, i) => (
            <div
              key={i}
              style={{
                padding: "12px",
                borderRadius: "8px",
                background:
                  r.lost > 0
                    ? "rgba(255, 71, 87, 0.2)"
                    : "rgba(46, 213, 115, 0.2)",
                border: `1px solid ${r.lost > 0 ? "#ff4757" : "#2ed573"}`,
                textAlign: "center",
                minWidth: "80px",
              }}
            >
              <div style={{ fontSize: "10px", opacity: 0.7 }}>Run {r.run}</div>
              <div style={{ fontSize: "20px", fontWeight: "bold" }}>
                {r.actual}
              </div>
              <div style={{ fontSize: "10px" }}>Expected: {r.expected}</div>
              {r.lost > 0 && (
                <div
                  style={{
                    fontSize: "12px",
                    color: "#ff4757",
                    fontWeight: "bold",
                  }}
                >
                  Lost: {r.lost}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="demo-card">
      <h2>🔐 Synchronization (Race Conditions)</h2>
      <p>
        <strong>Key Concept:</strong> <code>counter++</code> is NOT atomic! It's
        actually 3 operations: read → increment → write.
        <br />
        <em>
          When threads interleave these operations, increments get LOST. This is
          a race condition.
        </em>
      </p>

      <div
        style={{
          background: "rgba(255, 71, 87, 0.1)",
          border: "1px solid rgba(255, 71, 87, 0.3)",
          borderRadius: "8px",
          padding: "12px",
          marginBottom: "16px",
          fontSize: "13px",
        }}
      >
        <strong>What happens:</strong>
        <br />
        Thread A reads counter = 5<br />
        Thread B reads counter = 5<br />
        Thread A writes counter = 6<br />
        Thread B writes counter = 6 ←{" "}
        <strong style={{ color: "#ff4757" }}>One increment LOST!</strong>
      </div>

      <div className="button-group">
        <button
          onClick={runRaceCondition}
          disabled={loading}
          className="btn-danger"
        >
          ⚠️ Run Unsafe (Race Condition)
        </button>
        <button
          onClick={runInterlocked}
          disabled={loading}
          className="btn-success"
        >
          🔒 Run with Interlocked
        </button>
        <button onClick={runLock} disabled={loading} className="btn-primary">
          🔐 Run with Lock
        </button>
        <button onClick={clearAll} disabled={loading} className="btn-secondary">
          🗑️ Clear
        </button>
        {loading && <span className="loading-spinner"></span>}
      </div>

      {renderResults(raceResults, "❌ Unsafe Results (Race Condition)", true)}
      {renderResults(safeResults, "✅ Interlocked Results (Atomic)", false)}
      {renderResults(lockResults, "✅ Lock Results (Mutual Exclusion)", false)}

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

export default SynchronizationDemo;
