import React, { useState } from "react";

interface PitfallResult {
  name: string;
  problem: string;
  data: {
    pitfall?: string;
    problem?: string;
    duration?: number;
    codeExample?: {
      wrong?: string;
      Wrong?: string;
      right?: string;
      Right?: string;
    };
    correctApproach?: string;
    goldenRules?: string[];
    pitfalls?: Array<{ name: string; problem: string; fix: string }>;
    whatHappened?: string[];
    [key: string]: unknown;
  };
}

const AsyncPitfallsDemo: React.FC = () => {
  const [logs, setLogs] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [currentPitfall, setCurrentPitfall] = useState<PitfallResult | null>(
    null
  );
  const [fireForgetLogs, setFireForgetLogs] = useState<string[]>([]);

  const log = (msg: string) =>
    setLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);

  const runPitfall = async (endpoint: string, name: string) => {
    setLoading(true);
    setCurrentPitfall(null);
    log(`🔍 Demonstrating: ${name}...`);

    try {
      const res = await fetch(
        `http://localhost:5293/api/concurrency/pitfalls/${endpoint}`
      );
      const data = await res.json();

      setCurrentPitfall({
        name: data.pitfall || name,
        problem: data.problem || "",
        data: data,
      });

      log(`✅ ${name} demo complete`);

      if (data.whatHappened) {
        if (Array.isArray(data.whatHappened)) {
          data.whatHappened.forEach((item: string) => log(`   📋 ${item}`));
        } else {
          log(`   📋 ${data.whatHappened}`);
        }
      }
    } catch (err) {
      log(`❌ Error: ${err}`);
    } finally {
      setLoading(false);
    }
  };

  const runFireAndForget = async () => {
    setLoading(true);
    setCurrentPitfall(null);
    setFireForgetLogs([]);
    log(`🔍 Demonstrating: Fire-and-Forget...`);

    try {
      const res = await fetch(
        "http://localhost:5293/api/concurrency/pitfalls/fire-and-forget"
      );
      const data = await res.json();

      setCurrentPitfall({
        name: data.pitfall,
        problem: data.problem,
        data: data,
      });

      log(`⚠️ Response returned, but tasks are still running!`);
      log(`   Checking logs in 2 seconds...`);

      // Check logs after tasks complete
      setTimeout(async () => {
        const logsRes = await fetch(
          "http://localhost:5293/api/concurrency/pitfalls/logs"
        );
        const logsData = await logsRes.json();
        setFireForgetLogs(logsData.logs || []);
        log(
          `   📋 Final logs retrieved - see what happened in the background!`
        );
      }, 2000);
    } catch (err) {
      log(`❌ Error: ${err}`);
    } finally {
      setLoading(false);
    }
  };

  const showSummary = async () => {
    setLoading(true);
    try {
      const res = await fetch(
        "http://localhost:5293/api/concurrency/pitfalls/summary"
      );
      const data = await res.json();
      setCurrentPitfall({
        name: "Summary: All Pitfalls",
        problem: "Common async/await mistakes that cause bugs",
        data: data,
      });
    } catch (err) {
      log(`❌ Error: ${err}`);
    } finally {
      setLoading(false);
    }
  };

  const clearAll = () => {
    setLogs([]);
    setCurrentPitfall(null);
    setFireForgetLogs([]);
  };

  return (
    <div className="demo-card">
      <h2>⚠️ Async Pitfalls to Avoid</h2>
      <p>
        <strong>Key Concept:</strong> async/await has common traps that cause
        deadlocks, crashes, and silent failures.
        <br />
        <em>These demos show what NOT to do - learn from these mistakes!</em>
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
        <strong>🚨 Warning:</strong> These patterns are{" "}
        <strong>anti-patterns</strong>. The demos show what goes wrong when you
        use them!
      </div>

      <div className="button-group" style={{ flexWrap: "wrap" }}>
        <button
          onClick={() => runPitfall("async-void", "async void")}
          disabled={loading}
          className="btn-danger"
          title="Exceptions are unobservable!"
        >
          💥 async void
        </button>
        <button
          onClick={() => runPitfall("sync-over-async", ".Result/.Wait()")}
          disabled={loading}
          className="btn-danger"
          title="Can cause deadlocks!"
        >
          🔒 .Result / .Wait()
        </button>
        <button
          onClick={runFireAndForget}
          disabled={loading}
          className="btn-danger"
          title="Tasks run without supervision!"
        >
          🔥 Fire-and-Forget
        </button>
        <button
          onClick={() =>
            runPitfall("thread-starvation/20", "Thread Starvation")
          }
          disabled={loading}
          className="btn-danger"
          title="Blocks thread pool threads!"
        >
          😵 Thread Starvation
        </button>
        <button
          onClick={() => runPitfall("configure-await", "ConfigureAwait")}
          disabled={loading}
          className="btn-secondary"
          title="Context capture issues"
        >
          ⚙️ ConfigureAwait
        </button>
        <button
          onClick={showSummary}
          disabled={loading}
          className="btn-primary"
        >
          📋 Summary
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

      {currentPitfall && (
        <div
          style={{
            marginTop: "16px",
            background: "rgba(255, 71, 87, 0.1)",
            border: "1px solid rgba(255, 71, 87, 0.4)",
            borderRadius: "8px",
            padding: "16px",
          }}
        >
          <h3 style={{ margin: "0 0 12px 0", color: "#ff4757" }}>
            ⚠️ {currentPitfall.name}
          </h3>
          {currentPitfall.problem && (
            <p style={{ margin: "0 0 12px 0", fontWeight: "bold" }}>
              {currentPitfall.problem}
            </p>
          )}

          {currentPitfall.data.codeExample && (
            <div style={{ marginBottom: "12px" }}>
              <div style={{ color: "#ff4757", marginBottom: "4px" }}>
                ❌ Wrong:{" "}
                <code
                  style={{
                    background: "rgba(0,0,0,0.3)",
                    padding: "2px 6px",
                    borderRadius: "4px",
                  }}
                >
                  {(currentPitfall.data.codeExample as Record<string, string>)
                    .wrong ||
                    (currentPitfall.data.codeExample as Record<string, string>)
                      .Wrong}
                </code>
              </div>
              <div style={{ color: "#2ed573" }}>
                ✅ Right:{" "}
                <code
                  style={{
                    background: "rgba(0,0,0,0.3)",
                    padding: "2px 6px",
                    borderRadius: "4px",
                  }}
                >
                  {(currentPitfall.data.codeExample as Record<string, string>)
                    .right ||
                    (currentPitfall.data.codeExample as Record<string, string>)
                      .Right}
                </code>
              </div>
            </div>
          )}

          {currentPitfall.data.duration !== undefined && (
            <div style={{ fontSize: "14px", marginBottom: "8px" }}>
              ⏱️ Duration:{" "}
              <strong>{currentPitfall.data.duration as number}ms</strong>
            </div>
          )}

          {currentPitfall.data.correctApproach && (
            <div
              style={{
                background: "rgba(46, 213, 115, 0.2)",
                padding: "8px 12px",
                borderRadius: "4px",
                marginTop: "8px",
              }}
            >
              ✅ <strong>Correct Approach:</strong>{" "}
              {currentPitfall.data.correctApproach as string}
            </div>
          )}

          {currentPitfall.data.goldenRules && (
            <div style={{ marginTop: "12px" }}>
              <strong>Golden Rules:</strong>
              <ul style={{ margin: "8px 0", paddingLeft: "20px" }}>
                {(currentPitfall.data.goldenRules as string[]).map(
                  (rule, i) => (
                    <li key={i} style={{ marginBottom: "4px" }}>
                      {rule}
                    </li>
                  )
                )}
              </ul>
            </div>
          )}

          {currentPitfall.data.pitfalls && (
            <div style={{ marginTop: "12px" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: "13px",
                }}
              >
                <thead>
                  <tr
                    style={{ borderBottom: "1px solid rgba(255,255,255,0.2)" }}
                  >
                    <th style={{ textAlign: "left", padding: "8px" }}>
                      Pitfall
                    </th>
                    <th style={{ textAlign: "left", padding: "8px" }}>
                      Problem
                    </th>
                    <th style={{ textAlign: "left", padding: "8px" }}>Fix</th>
                  </tr>
                </thead>
                <tbody>
                  {(
                    currentPitfall.data.pitfalls as Array<{
                      name: string;
                      problem: string;
                      fix: string;
                    }>
                  ).map((p, i) => (
                    <tr
                      key={i}
                      style={{
                        borderBottom: "1px solid rgba(255,255,255,0.1)",
                      }}
                    >
                      <td style={{ padding: "8px", color: "#ff4757" }}>
                        {p.name}
                      </td>
                      <td style={{ padding: "8px" }}>{p.problem}</td>
                      <td style={{ padding: "8px", color: "#2ed573" }}>
                        {p.fix}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {fireForgetLogs.length > 0 && (
        <div
          style={{
            marginTop: "16px",
            background: "rgba(255, 165, 2, 0.1)",
            border: "1px solid rgba(255, 165, 2, 0.4)",
            borderRadius: "8px",
            padding: "12px",
          }}
        >
          <h4 style={{ margin: "0 0 8px 0", color: "#ffa502" }}>
            🔥 Fire-and-Forget Background Logs (retrieved 2s later):
          </h4>
          {fireForgetLogs.map((l, i) => (
            <div
              key={i}
              style={{
                padding: "4px 8px",
                fontSize: "13px",
                color:
                  l.includes("exception") || l.includes("LOST")
                    ? "#ff4757"
                    : "#fff",
              }}
            >
              {l}
            </div>
          ))}
        </div>
      )}

      <div className="log-box">
        <strong>Activity Log:</strong>
        {logs.length === 0 && (
          <div style={{ opacity: 0.5 }}>
            Click a button to see the pitfall in action...
          </div>
        )}
        {logs.map((log, i) => (
          <div key={i}>{log}</div>
        ))}
      </div>
    </div>
  );
};

export default AsyncPitfallsDemo;
