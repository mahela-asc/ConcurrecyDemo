import React, { useState } from "react";

interface TaskResult {
  taskId: number;
  threadId: number;
  duration: number;
}

const ParallelismDemo: React.FC = () => {
  const [logs, setLogs] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [sequentialTasks, setSequentialTasks] = useState<TaskResult[]>([]);
  const [parallelTasks, setParallelTasks] = useState<TaskResult[]>([]);
  const [comparison, setComparison] = useState<{
    sequential: number;
    parallel: number;
  } | null>(null);

  const log = (msg: string) =>
    setLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);

  const runSequential = async () => {
    setLoading(true);
    setSequentialTasks([]);
    setComparison(null);
    log("Starting Sequential Processing (single thread)...");

    try {
      const res = await fetch(
        "http://localhost:5293/api/concurrency/sequential"
      );
      const data = await res.json();
      setSequentialTasks(data.tasks);
      log(
        `✅ Total: ${data.totalDuration}ms using ${data.uniqueThreads} thread`
      );
      log(`💡 ${data.explanation}`);
      setComparison((prev) => ({
        sequential: data.totalDuration,
        parallel: prev?.parallel || 0,
      }));
    } catch (err) {
      log(`Error: ${err}`);
    } finally {
      setLoading(false);
    }
  };

  const runParallel = async () => {
    setLoading(true);
    setParallelTasks([]);
    setComparison(null);
    log("Starting Parallel Processing (multiple threads)...");

    try {
      const res = await fetch("http://localhost:5293/api/concurrency/parallel");
      const data = await res.json();
      setParallelTasks(data.tasks);
      log(
        `⚡ Total: ${data.totalDuration}ms using ${data.uniqueThreads} threads`
      );
      log(`🚀 ${data.speedup}`);
      log(`💡 ${data.explanation}`);
      setComparison((prev) => ({
        sequential: prev?.sequential || 0,
        parallel: data.totalDuration,
      }));
    } catch (err) {
      log(`Error: ${err}`);
    } finally {
      setLoading(false);
    }
  };

  const runBoth = async () => {
    setLogs([]);
    setSequentialTasks([]);
    setParallelTasks([]);
    log("📊 Running comparison...");
    await runSequential();
    await runParallel();
  };

  const clearAll = () => {
    setLogs([]);
    setSequentialTasks([]);
    setParallelTasks([]);
    setComparison(null);
  };

  const getThreadColor = (threadId: number) => {
    const colors = [
      "#ff6b6b",
      "#4ecdc4",
      "#45b7d1",
      "#96ceb4",
      "#ffeaa7",
      "#dfe6e9",
      "#a29bfe",
      "#fd79a8",
    ];
    return colors[threadId % colors.length];
  };

  const renderTaskBars = (tasks: TaskResult[], label: string) => {
    if (tasks.length === 0) return null;
    const maxDuration = Math.max(...tasks.map((t) => t.duration));
    const uniqueThreads = [...new Set(tasks.map((t) => t.threadId))];

    return (
      <div style={{ marginBottom: "16px" }}>
        <h4 style={{ margin: "8px 0", color: "#00d4ff" }}>
          {label} ({uniqueThreads.length} thread
          {uniqueThreads.length > 1 ? "s" : ""})
        </h4>
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          {tasks.map((task, i) => (
            <div
              key={i}
              style={{ display: "flex", alignItems: "center", gap: "8px" }}
            >
              <span style={{ width: "60px", fontSize: "12px" }}>
                Task {task.taskId}
              </span>
              <div
                style={{
                  width: `${(task.duration / maxDuration) * 100}%`,
                  minWidth: "50px",
                  height: "24px",
                  backgroundColor: getThreadColor(task.threadId),
                  borderRadius: "4px",
                  display: "flex",
                  alignItems: "center",
                  paddingLeft: "8px",
                  fontSize: "11px",
                  color: "#000",
                }}
              >
                {task.duration}ms (Thread {task.threadId})
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="demo-card">
      <h2>🚀 Parallelism (CPU Bound)</h2>
      <p>
        <strong>Key Concept:</strong> CPU-bound work benefits from multiple
        cores. Parallel.For distributes work across threads.
        <br />
        <em>
          8 tasks × ~500ms each = ~4000ms sequential, but ~500ms parallel on 8
          cores!
        </em>
      </p>

      <div className="button-group">
        <button
          onClick={runSequential}
          disabled={loading}
          className="btn-secondary"
        >
          ⏳ Run Sequential
        </button>
        <button
          onClick={runParallel}
          disabled={loading}
          className="btn-primary"
        >
          ⚡ Run Parallel
        </button>
        <button onClick={runBoth} disabled={loading} className="btn-success">
          📊 Compare Both
        </button>
        <button onClick={clearAll} disabled={loading} className="btn-secondary">
          🗑️ Clear
        </button>
        {loading && <span className="loading-spinner"></span>}
      </div>

      {comparison && comparison.sequential > 0 && comparison.parallel > 0 && (
        <div
          style={{
            display: "flex",
            gap: "20px",
            margin: "16px 0",
            padding: "16px",
            background: "rgba(0, 212, 255, 0.1)",
            borderRadius: "8px",
          }}
        >
          <div style={{ flex: 1, textAlign: "center" }}>
            <div
              style={{ fontSize: "32px", fontWeight: "bold", color: "#888" }}
            >
              {comparison.sequential}ms
            </div>
            <div>Sequential</div>
          </div>
          <div style={{ flex: 1, textAlign: "center" }}>
            <div
              style={{ fontSize: "32px", fontWeight: "bold", color: "#2ed573" }}
            >
              {comparison.parallel}ms
            </div>
            <div>Parallel</div>
          </div>
          <div style={{ flex: 1, textAlign: "center" }}>
            <div
              style={{ fontSize: "32px", fontWeight: "bold", color: "#00d4ff" }}
            >
              {(comparison.sequential / comparison.parallel).toFixed(1)}x
            </div>
            <div>Speedup!</div>
          </div>
        </div>
      )}

      {renderTaskBars(sequentialTasks, "Sequential Execution")}
      {renderTaskBars(parallelTasks, "Parallel Execution")}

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

export default ParallelismDemo;
