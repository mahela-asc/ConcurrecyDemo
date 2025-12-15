import BlockingDemo from "./components/BlockingDemo";
import AsyncPitfallsDemo from "./components/AsyncPitfallsDemo";
import ParallelismDemo from "./components/ParallelismDemo";
import SynchronizationDemo from "./components/SynchronizationDemo";
import ChannelsDemo from "./components/ChannelsDemo";
import "./App.css";

function App() {
  return (
    <div className="App">
      <h1>Concurrency with .NET - Visualizer</h1>
      <BlockingDemo />
      <AsyncPitfallsDemo />
      <ParallelismDemo />
      <SynchronizationDemo />
      <ChannelsDemo />
    </div>
  );
}

export default App;
