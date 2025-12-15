using System.Threading.Channels;

namespace ConcurrencyApi.Services
{
    public class MessageQueueService : BackgroundService
    {
        private readonly Channel<string> _channel;
        public int ProcessedCount { get; private set; }
        public List<string> ProcessedMessages { get; private set; } = new List<string>();

        public MessageQueueService()
        {
            // Create an unbounded channel
            _channel = Channel.CreateUnbounded<string>();
        }

        public async ValueTask EnqueueAsync(string message)
        {
            await _channel.Writer.WriteAsync(message);
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            await foreach (var message in _channel.Reader.ReadAllAsync(stoppingToken))
            {
                // Simulate processing
                await Task.Delay(500); // 500ms processing time
                ProcessedCount++;
                lock (ProcessedMessages)
                {
                    ProcessedMessages.Add($"[{DateTime.Now:HH:mm:ss}] Processed: {message}");
                    if (ProcessedMessages.Count > 20) ProcessedMessages.RemoveAt(0); // Keep last 20
                }
            }
        }
    }
}