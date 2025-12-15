using Microsoft.AspNetCore.Mvc;
using System.Diagnostics;
using ConcurrencyApi.Services;
using System.Collections.Concurrent;

namespace ConcurrencyApi.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ConcurrencyController : ControllerBase
    {
        private readonly MessageQueueService _queueService;

        public ConcurrencyController(MessageQueueService queueService)
        {
            _queueService = queueService;
        }

        // =====================================================
        // 1. BLOCKING vs ASYNC - Demonstrates thread utilization
        // =====================================================

        [HttpGet("blocking")]
        public IActionResult GetBlocking()
        {
            var sw = Stopwatch.StartNew();
            var threadId = Environment.CurrentManagedThreadId;
            
            // This BLOCKS the thread - it cannot do anything else
            Thread.Sleep(2000); 
            
            sw.Stop();
            return Ok(new { 
                Message = "Blocking operation completed", 
                Duration = sw.ElapsedMilliseconds, 
                ThreadId = threadId,
                ThreadIdAfter = Environment.CurrentManagedThreadId,
                Explanation = "Thread was HELD for entire duration. Same thread before and after."
            });
        }

        [HttpGet("async")]
        public async Task<IActionResult> GetAsync()
        {
            var sw = Stopwatch.StartNew();
            var threadIdBefore = Environment.CurrentManagedThreadId;
            
            // This YIELDS the thread back to the pool while waiting
            await Task.Delay(2000);
            
            var threadIdAfter = Environment.CurrentManagedThreadId;
            sw.Stop();
            return Ok(new { 
                Message = "Async operation completed", 
                Duration = sw.ElapsedMilliseconds, 
                ThreadIdBefore = threadIdBefore,
                ThreadIdAfter = threadIdAfter,
                ThreadChanged = threadIdBefore != threadIdAfter,
                Explanation = "Thread was RELEASED during wait. May resume on different thread!"
            });
        }

        // Fire multiple requests to show scalability difference
        [HttpGet("blocking-multiple/{count}")]
        public IActionResult GetBlockingMultiple(int count)
        {
            var sw = Stopwatch.StartNew();
            var threadIds = new ConcurrentBag<int>();
            
            // All run sequentially on thread pool - can exhaust threads!
            Parallel.For(0, count, new ParallelOptions { MaxDegreeOfParallelism = count }, i =>
            {
                threadIds.Add(Environment.CurrentManagedThreadId);
                Thread.Sleep(500); // Each blocks a thread
            });
            
            sw.Stop();
            return Ok(new { 
                Message = $"Completed {count} blocking operations", 
                Duration = sw.ElapsedMilliseconds,
                UniqueThreadsUsed = threadIds.Distinct().Count(),
                ExpectedMinTime = count * 500 / Environment.ProcessorCount,
                Explanation = "Each operation HELD a thread. Limited parallelism!"
            });
        }

        [HttpGet("async-multiple/{count}")]
        public async Task<IActionResult> GetAsyncMultiple(int count)
        {
            var sw = Stopwatch.StartNew();
            var threadIds = new ConcurrentBag<int>();
            
            // All can run truly concurrently - threads released during await
            var tasks = Enumerable.Range(0, count).Select(async i =>
            {
                threadIds.Add(Environment.CurrentManagedThreadId);
                await Task.Delay(500); // Thread released during delay
                threadIds.Add(Environment.CurrentManagedThreadId);
            });
            
            await Task.WhenAll(tasks);
            
            sw.Stop();
            return Ok(new { 
                Message = $"Completed {count} async operations", 
                Duration = sw.ElapsedMilliseconds,
                UniqueThreadsUsed = threadIds.Distinct().Count(),
                ExpectedTime = 500, // All run concurrently!
                Explanation = "All operations ran CONCURRENTLY. ~500ms total regardless of count!"
            });
        }

        // =====================================================
        // 1B. ASYNC PITFALLS - Common mistakes to avoid
        // =====================================================

        // Static list to track fire-and-forget tasks and errors
        private static readonly List<string> _pitfallLogs = new();
        private static readonly object _logLock = new();

        [HttpGet("pitfalls/clear")]
        public IActionResult ClearPitfallLogs()
        {
            lock (_logLock)
            {
                _pitfallLogs.Clear();
            }
            return Ok(new { Message = "Pitfall logs cleared" });
        }

        [HttpGet("pitfalls/logs")]
        public IActionResult GetPitfallLogs()
        {
            lock (_logLock)
            {
                return Ok(new { Logs = _pitfallLogs.ToList() });
            }
        }

        // PITFALL 1: async void - Exceptions are unobservable!
        [HttpGet("pitfalls/async-void")]
        public IActionResult DemoAsyncVoid()
        {
            lock (_logLock) { _pitfallLogs.Clear(); }
            
            // This is WRONG - async void methods can't be awaited
            // Exceptions will crash the app or be silently swallowed!
            AsyncVoidMethod();
            
            Thread.Sleep(500); // Give it time to fail
            
            lock (_logLock)
            {
                return Ok(new { 
                    Pitfall = "async void",
                    Problem = "Cannot await, exceptions are unobservable and can crash the app!",
                    WhatHappened = _pitfallLogs.ToList(),
                    CorrectApproach = "Always use async Task, never async void (except for event handlers)",
                    CodeExample = new {
                        Wrong = "async void DoWork() { await Task.Delay(100); throw new Exception(); }",
                        Right = "async Task DoWorkAsync() { await Task.Delay(100); throw new Exception(); }"
                    }
                });
            }
        }

        // async void - the dangerous pattern
        private async void AsyncVoidMethod()
        {
            try
            {
                lock (_logLock) { _pitfallLogs.Add("async void method started..."); }
                await Task.Delay(100);
                lock (_logLock) { _pitfallLogs.Add("About to throw exception in async void..."); }
                // In real scenarios, this exception would be UNOBSERVABLE!
                // We catch it here to prevent app crash for demo purposes
                throw new InvalidOperationException("This exception would crash the app!");
            }
            catch (Exception ex)
            {
                lock (_logLock) { _pitfallLogs.Add($"Exception caught INSIDE async void: {ex.Message}"); }
                lock (_logLock) { _pitfallLogs.Add("⚠️ If not caught here, this would CRASH the application!"); }
            }
        }

        // PITFALL 2: .Result / .Wait() - Can cause deadlocks!
        [HttpGet("pitfalls/sync-over-async")]
        public IActionResult DemoSyncOverAsync()
        {
            var sw = Stopwatch.StartNew();
            var threadBefore = Environment.CurrentManagedThreadId;
            
            // This is WRONG in UI/ASP.NET contexts - can deadlock!
            // In ASP.NET Core it works but starves the thread pool
            var result = SlowAsyncOperation().Result; // BLOCKING!
            
            sw.Stop();
            return Ok(new { 
                Pitfall = ".Result / .Wait() (Sync-over-Async)",
                Problem = "Blocks the calling thread waiting for async result. Can deadlock in UI apps!",
                Duration = sw.ElapsedMilliseconds,
                ThreadBlocked = threadBefore,
                WhatHappened = "Thread was BLOCKED for entire async operation duration",
                RealWorldIssue = "In WPF/WinForms/old ASP.NET, this DEADLOCKS because the sync context can't resume",
                CorrectApproach = "Use 'await' all the way up the call stack",
                CodeExample = new {
                    Wrong = "var data = GetDataAsync().Result;",
                    AlsoWrong = "GetDataAsync().Wait();",
                    Right = "var data = await GetDataAsync();"
                }
            });
        }

        private async Task<string> SlowAsyncOperation()
        {
            await Task.Delay(1000);
            return "Operation completed";
        }

        // PITFALL 3: Fire-and-forget - Lost tasks!
        [HttpGet("pitfalls/fire-and-forget")]
        public IActionResult DemoFireAndForget()
        {
            lock (_logLock) { _pitfallLogs.Clear(); }
            
            // This is WRONG - task is not awaited, exceptions are lost!
            _ = FireAndForgetTask(); // Deliberately discarding with _
            
            // Also wrong - just calling without await
            #pragma warning disable CS4014
            AnotherFireAndForgetTask();
            #pragma warning restore CS4014
            
            Thread.Sleep(100); // Response returns before tasks complete!
            
            lock (_logLock)
            {
                var logsNow = _pitfallLogs.ToList();
                
                return Ok(new { 
                    Pitfall = "Fire-and-Forget Tasks",
                    Problem = "Task runs without supervision. Exceptions are lost, no way to know if it succeeded!",
                    TasksStarted = 2,
                    LogsWhenReturning = logsNow,
                    Note = "Response returned BEFORE tasks completed! Check /pitfalls/logs in 2 seconds to see final state.",
                    RealWorldIssue = "Background work silently fails, data corruption, lost operations",
                    CorrectApproach = "Use proper background services, or at minimum log exceptions",
                    CodeExample = new {
                        Wrong = "_ = SendEmailAsync(user);  // Fire and forget",
                        Right = "await SendEmailAsync(user);  // Or use IHostedService for background work"
                    }
                });
            }
        }

        private async Task FireAndForgetTask()
        {
            lock (_logLock) { _pitfallLogs.Add("[Task 1] Started..."); }
            await Task.Delay(1000);
            lock (_logLock) { _pitfallLogs.Add("[Task 1] Completed (1 second later - but who noticed?)"); }
        }

        private async Task AnotherFireAndForgetTask()
        {
            lock (_logLock) { _pitfallLogs.Add("[Task 2] Started..."); }
            await Task.Delay(500);
            lock (_logLock) { _pitfallLogs.Add("[Task 2] Throwing exception that NO ONE will see!"); }
            throw new Exception("This exception is LOST forever!");
        }

        // PITFALL 4: Thread Starvation (sync-over-async at scale)
        [HttpGet("pitfalls/thread-starvation/{count}")]
        public IActionResult DemoThreadStarvation(int count)
        {
            var sw = Stopwatch.StartNew();
            var threadPool = new ConcurrentBag<int>();
            
            ThreadPool.GetMinThreads(out int minWorker, out int minIO);
            ThreadPool.GetMaxThreads(out int maxWorker, out int maxIO);
            ThreadPool.GetAvailableThreads(out int availWorker, out int availIO);
            
            var before = new { MinWorker = minWorker, AvailableWorker = availWorker, MaxWorker = maxWorker };
            
            // Each of these blocks a thread pool thread!
            Parallel.For(0, count, new ParallelOptions { MaxDegreeOfParallelism = count }, i =>
            {
                threadPool.Add(Environment.CurrentManagedThreadId);
                // Sync-over-async pattern - BLOCKS thread pool threads
                SlowAsyncOperation().Wait();
            });
            
            ThreadPool.GetAvailableThreads(out int availWorkerAfter, out int availIOAfter);
            sw.Stop();
            
            return Ok(new { 
                Pitfall = "Thread Pool Starvation",
                Problem = $"Blocked {count} threads with sync-over-async. New requests must wait for threads!",
                Duration = sw.ElapsedMilliseconds,
                ThreadsUsed = threadPool.Distinct().Count(),
                ThreadPoolBefore = before,
                ThreadPoolAfter = new { AvailableWorker = availWorkerAfter },
                RealWorldIssue = "Server becomes unresponsive under load - all threads blocked waiting!",
                CorrectApproach = "Use async/await properly, never block on async code",
                ExpectedWithProperAsync = $"~1000ms (concurrent), you got {sw.ElapsedMilliseconds}ms (sequential-ish)"
            });
        }

        // PITFALL 5: ConfigureAwait(false) misunderstanding
        [HttpGet("pitfalls/configure-await")]
        public async Task<IActionResult> DemoConfigureAwait()
        {
            var uiThread = Environment.CurrentManagedThreadId;
            
            // In library code, ConfigureAwait(false) is important
            await Task.Delay(100).ConfigureAwait(false);
            
            var afterThread = Environment.CurrentManagedThreadId;
            
            return Ok(new { 
                Pitfall = "ConfigureAwait(false) / SynchronizationContext",
                ThreadBefore = uiThread,
                ThreadAfter = afterThread,
                Explanation = new {
                    InLibraries = "Use ConfigureAwait(false) to avoid capturing sync context - better performance",
                    InUICode = "DON'T use ConfigureAwait(false) if you need to update UI after await",
                    InASPNETCore = "No sync context, so ConfigureAwait(false) is optional but good practice in libraries"
                },
                Problem = "In WPF/WinForms: forgetting ConfigureAwait(false) in libraries can cause deadlocks with .Result",
                CodeExample = new {
                    LibraryCode = "await httpClient.GetAsync(url).ConfigureAwait(false);",
                    UICode = "await LoadDataAsync(); // Don't use ConfigureAwait(false) - need UI context"
                },
                DeadlockScenario = @"
                    // In WPF button click handler:
                    void Button_Click() {
                        var data = GetDataAsync().Result;  // DEADLOCK!
                    }
                    async Task<Data> GetDataAsync() {
                        await Task.Delay(100);  // Tries to resume on UI thread, but it's blocked!
                        return data;
                    }
                "
            });
        }

        // Summary endpoint
        [HttpGet("pitfalls/summary")]
        public IActionResult GetPitfallsSummary()
        {
            return Ok(new {
                Title = "Async/Await Pitfalls to Avoid",
                Pitfalls = new[] {
                    new { 
                        Name = "async void", 
                        Problem = "Exceptions crash app or are lost", 
                        Fix = "Use async Task" 
                    },
                    new { 
                        Name = ".Result / .Wait()", 
                        Problem = "Blocks threads, can deadlock", 
                        Fix = "Use await" 
                    },
                    new { 
                        Name = "Sync-over-async", 
                        Problem = "Thread pool starvation", 
                        Fix = "Async all the way" 
                    },
                    new { 
                        Name = "Fire-and-forget", 
                        Problem = "Lost exceptions and tasks", 
                        Fix = "Await or use background services" 
                    },
                    new { 
                        Name = "Missing ConfigureAwait(false)", 
                        Problem = "Deadlocks in UI apps when combined with .Result", 
                        Fix = "Use ConfigureAwait(false) in libraries" 
                    }
                },
                GoldenRules = new[] {
                    "1. async all the way - don't mix sync and async",
                    "2. Never use async void except for event handlers",
                    "3. Never use .Result or .Wait() on tasks",
                    "4. Use ConfigureAwait(false) in library code",
                    "5. Don't fire-and-forget without proper error handling"
                }
            });
        }

        // =====================================================
        // 2. PARALLELISM - CPU-bound work distribution
        // =====================================================

        [HttpGet("sequential")]
        public IActionResult GetSequential()
        {
            var sw = Stopwatch.StartNew();
            var results = new List<WorkResult>();
            var threadId = Environment.CurrentManagedThreadId;
            
            for (int i = 0; i < 8; i++)
            {
                var taskSw = Stopwatch.StartNew();
                var calcResult = HeavyCalculation();
                taskSw.Stop();
                results.Add(new WorkResult { 
                    TaskId = i, 
                    ThreadId = threadId, 
                    Duration = taskSw.ElapsedMilliseconds 
                });
            }
            
            sw.Stop();
            return Ok(new { 
                Message = "Sequential processing completed", 
                TotalDuration = sw.ElapsedMilliseconds,
                Tasks = results,
                UniqueThreads = 1,
                Explanation = "All work done on SINGLE thread. Total time = sum of all task times."
            });
        }

        [HttpGet("parallel")]
        public IActionResult GetParallel()
        {
            var sw = Stopwatch.StartNew();
            var results = new ConcurrentBag<WorkResult>();
            
            Parallel.For(0, 8, i =>
            {
                var taskSw = Stopwatch.StartNew();
                var calcResult = HeavyCalculation();
                taskSw.Stop();
                results.Add(new WorkResult { 
                    TaskId = i, 
                    ThreadId = Environment.CurrentManagedThreadId, 
                    Duration = taskSw.ElapsedMilliseconds 
                });
            });

            sw.Stop();
            var uniqueThreads = results.Select(r => r.ThreadId).Distinct().Count();
            return Ok(new { 
                Message = "Parallel processing completed", 
                TotalDuration = sw.ElapsedMilliseconds,
                Tasks = results.OrderBy(r => r.TaskId),
                UniqueThreads = uniqueThreads,
                Speedup = $"~{uniqueThreads}x faster (using {uniqueThreads} threads)",
                Explanation = "Work distributed across CPU cores. Total time ≈ longest single task!"
            });
        }

        private long HeavyCalculation()
        {
            double result = 0;
            for (int i = 0; i < 30_000_000; i++)
            {
                result += Math.Sqrt(i) * Math.Sin(i);
            }
            return (long)result;
        }

        private class WorkResult
        {
            public int TaskId { get; set; }
            public int ThreadId { get; set; }
            public long Duration { get; set; }
        }

        // =====================================================
        // 3. SYNCHRONIZATION - Race conditions visualization
        // =====================================================
        
        private static int _sharedCounter = 0;
        private static readonly object _lock = new object();

        [HttpGet("race-condition")]
        public IActionResult GetRaceCondition()
        {
            var results = new List<RaceResult>();
            
            // Run multiple times to show inconsistency
            for (int run = 1; run <= 5; run++)
            {
                _sharedCounter = 0;
                Parallel.For(0, 10000, i =>
                {
                    _sharedCounter++; // NOT thread-safe: read-modify-write is not atomic
                });
                results.Add(new RaceResult { 
                    Run = run, 
                    Expected = 10000, 
                    Actual = _sharedCounter,
                    Lost = 10000 - _sharedCounter
                });
            }
            
            return Ok(new { 
                Message = "Race condition demonstration", 
                Results = results,
                Explanation = "counter++ is NOT atomic: Thread A reads 5, Thread B reads 5, both write 6. One increment LOST!"
            });
        }

        [HttpGet("thread-safe")]
        public IActionResult GetThreadSafe()
        {
            var results = new List<RaceResult>();
            
            for (int run = 1; run <= 5; run++)
            {
                _sharedCounter = 0;
                Parallel.For(0, 10000, i =>
                {
                    Interlocked.Increment(ref _sharedCounter); // Atomic operation
                });
                results.Add(new RaceResult { 
                    Run = run, 
                    Expected = 10000, 
                    Actual = _sharedCounter,
                    Lost = 10000 - _sharedCounter
                });
            }
            
            return Ok(new { 
                Message = "Thread-safe increment using Interlocked", 
                Results = results,
                Explanation = "Interlocked.Increment is ATOMIC - no lost updates!"
            });
        }

        [HttpGet("lock-demo")]
        public IActionResult GetLockDemo()
        {
            var results = new List<RaceResult>();
            
            for (int run = 1; run <= 5; run++)
            {
                _sharedCounter = 0;
                Parallel.For(0, 10000, i =>
                {
                    lock (_lock) // Only one thread can enter at a time
                    {
                        _sharedCounter++;
                    }
                });
                results.Add(new RaceResult { 
                    Run = run, 
                    Expected = 10000, 
                    Actual = _sharedCounter,
                    Lost = 10000 - _sharedCounter
                });
            }
            
            return Ok(new { 
                Message = "Thread-safe increment using lock", 
                Results = results,
                Explanation = "lock ensures only ONE thread executes the block at a time."
            });
        }

        // Keep old endpoints for compatibility
        [HttpGet("unsafe")]
        public IActionResult GetUnsafe()
        {
            _sharedCounter = 0;
            Parallel.For(0, 10000, i =>
            {
                _sharedCounter++;
            });
            return Ok(new { Message = "Unsafe increment completed", Expected = 10000, Actual = _sharedCounter });
        }

        [HttpGet("safe")]
        public IActionResult GetSafe()
        {
            _sharedCounter = 0;
            Parallel.For(0, 10000, i =>
            {
                lock (_lock)
                {
                    _sharedCounter++;
                }
            });
            return Ok(new { Message = "Safe increment completed (Lock)", Expected = 10000, Actual = _sharedCounter });
        }

        private class RaceResult
        {
            public int Run { get; set; }
            public int Expected { get; set; }
            public int Actual { get; set; }
            public int Lost { get; set; }
        }

        // =====================================================
        // 4. CHANNELS - Producer/Consumer Pattern
        // =====================================================

        [HttpPost("channel/send")]
        public async Task<IActionResult> SendMessage([FromBody] string message)
        {
            var timestamp = DateTime.Now;
            await _queueService.EnqueueAsync(message);
            return Ok(new { 
                Message = "Message queued", 
                QueuedAt = timestamp.ToString("HH:mm:ss.fff"),
                Explanation = "Message added to channel. Background worker will process it."
            });
        }

        [HttpGet("channel/status")]
        public IActionResult GetChannelStatus()
        {
            return Ok(new { 
                ProcessedCount = _queueService.ProcessedCount, 
                RecentMessages = _queueService.ProcessedMessages,
                Explanation = "Channel decouples producers from consumers. Worker processes at its own pace."
            });
        }
    }
}