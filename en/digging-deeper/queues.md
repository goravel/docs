# Queues

## Introduction

When building your web application, there may be tasks, like parsing and storing an uploaded CSV file, that take too long to complete during a web request. Fortunately, Goravel offers a solution by allowing you to create queued jobs that can run in the background. This way, by moving time-intensive tasks to a queue, your application can respond to web requests much faster and provide a better user experience for your customers. To implement this feature, we use `facades.Queue()`.

### Connections Vs. Queues

Before delving into Goravel queues, it's important to understand the difference between "connections" and "queues". In the configuration file, `config/queue.go`, you'll find an array for `connections` configuration. This option specifies the connections to backend queue services like Redis. However, every queue connection can have multiple "queues", which can be thought of as different stacks or piles of queued jobs.

It's essential to note that each connection configuration example in the queue configuration file includes a `queue` attribute. This attribute is the default queue to which jobs will be dispatched when they are sent to a given connection. In simpler terms, if you dispatch a job without explicitly defining which queue it should be dispatched to, the job will be placed in the queue defined in the queue attribute of the connection configuration.

```go
// This job is sent to the default connection's default queue
err := facades.Queue().Job(&jobs.Test{}, []queue.Arg{
  {Type: "int", Value: 1},
}).Dispatch()

// This job is sent to the default connection's "emails" queue
err := facades.Queue().Job(&jobs.Test{}, []queue.Arg{
  {Type: "int", Value: 1},
}).OnQueue("emails").Dispatch()
```

## Driver

The queue configuration file is stored in `config/queue.go`, and different queue drivers can be set in the configuration file.

Pick the driver by where the work should run:

- `sync` executes the job inline in the current process, which suits tests and local runs.
- `database` keeps jobs in the SQL database the application already runs, with no extra service.
- The [Redis package](https://github.com/goravel/redis) is for throughput, when job volume outgrows the database table.
- The [Kafka package](https://github.com/goravel/kafka) runs jobs on Kafka and receives messages in batches.

### Sync Driver

The sync driver is the default driver, it will not push tasks to the queue, but execute directly in the current process.

### Database Driver

To use the `database` driver, you need to create a database table to store tasks first: [20210101000001_create_jobs_table.go](https://github.com/goravel/goravel/blob/master/database/migrations/20210101000001_create_jobs_table.go). The migration file is located in the `database/migrations` directory by default.

### Custom Driver

If the current driver cannot meet your needs, you can customize the driver. You need to implement the [Driver](https://github.com/goravel/framework/blob/master/contracts/queue/driver.go#L14) interface in `contracts/queue/driver.go`.

Official implementations are the [Redis driver](https://github.com/goravel/redis) and the [Kafka driver](https://github.com/goravel/kafka). Refer to them when you implement your own custom driver.

After implementing the custom driver, you can add the configuration to `config/queue.go`:

```go
...
"connections": map[string]any{
  "redis": map[string]any{
    "driver": "custom",
    "connection": "default",
    "queue": "default",
    "concurrent": 5,
    "retry_after": 60,
    "via": func() (queue.Driver, error) {
        return redisfacades.Queue("redis") // The redis value is the key of connections
    },
  },
},
```

### Batch-Receive Drivers

For high-throughput scenarios (e.g., Kafka, RabbitMQ with consumer channels), you can optionally implement the `DriverWithReceive` interface to enable batch message consumption with blocking semantics. When a driver implements this interface, the queue worker automatically uses `Receive` instead of `Pop`, reducing polling overhead and improving throughput:

```go
import (
  "context"
  "github.com/goravel/framework/contracts/queue"
)

type KafkaDriver struct{}

// Implement the base Driver interface
func (d *KafkaDriver) Driver() string {
  return "kafka"
}

func (d *KafkaDriver) Push(task queue.Task, queue string) error {
  // push job to Kafka
}

func (d *KafkaDriver) Pop(queue string) (queue.ReservedJob, error) {
  // standard single-job pop
}

// Implement the optional DriverWithReceive for batch consumption
func (d *KafkaDriver) Receive(ctx context.Context, queue string, count int) ([]queue.ReservedJob, error) {
  // batch receive up to `count` jobs, blocking until at least one is available or ctx expires
}
```

When `Receive` is available, the worker runs a blocking batch loop with a 5-second per-call timeout and exponential backoff (100ms–3.2s) on errors or empty batches. The `context.Context` is canceled on worker shutdown, ensuring clean termination.

## Creating Jobs

### Generating Job Classes

By default, all of the jobs for your application are stored in the `app/jobs` directory. If the `app/Jobs` directory doesn't exist, it will be created when you run the `make:job` Artisan command:

```shell
go run . artisan make:job ProcessPodcast
go run . artisan make:job user/ProcessPodcast
```

### Register Jobs

A new job created by `make:job` will be registered automatically in the `bootstrap/jobs.go::Jobs()` function and the function will be called by `WithJobs`. You need register the job manually if you create the job file by yourself.

```go
func Boot() contractsfoundation.Application {
	return foundation.Setup().
		WithJobs(Jobs).
		WithConfig(config.Boot).
		Create()
}
```

### Class Structure

Job classes are very simple, consisting of two methods: `Signature` and `Handle`. `Signature` serves as a task's distinct identifier, while `Handle` executes when the queue processes the task. Additionally, the `[]queue.Arg{}` passed when the task executes will be transmitted into `Handle`:

```go
package jobs

type ProcessPodcast struct {
}

// Signature The name and signature of the job.
func (r *ProcessPodcast) Signature() string {
  return "process_podcast"
}

// Handle Execute the job.
func (r *ProcessPodcast) Handle(args ...any) error {
  return nil
}
```

#### Job Retry

Job classes support an optional `ShouldRetry(err error, attempt, maxTries int) (retryable bool, delay time.Duration)` method, which is used to control job retry. When a job implementing it fails, the queue worker **releases** the job back to the queue instead of immediately retrying it in-memory. The attempt count is persisted with the reservation, so retries survive worker restarts, respect the release delay, and can be picked up by any worker.

- `retryable = true` — the job is released back to the queue and runs again after `delay`, with its attempt count preserved.
- `retryable = false` — the job is marked as failed and recorded in the `failed_jobs` table.
- `maxTries` — the queue worker's configured `Tries` (`queue.Args.Tries` for `Worker(args)`, or `1` for the no-argument `Worker()`). Jobs without their own retry policy fall back to it; jobs with their own policy typically ignore it.

```go
// ShouldRetry determines if the job should be retried based on the error.
func (r *ProcessPodcast) ShouldRetry(err error, attempt, maxTries int) (retryable bool, delay time.Duration) {
  return true, 10 * time.Second
}
```

For example, the following job fails on its first two attempts and succeeds on the third. It ignores `maxTries` because it declares its own retry policy:

```go
// ShouldRetry retries while the attempt count is within the failure window,
// then gives up and lets the job land in failed_jobs.
func (r *TestRetryable) ShouldRetry(err error, attempt, maxTries int) (bool, time.Duration) {
  if attempt <= 2 {
    return true, 100 * time.Millisecond
  }

  return false, 0
}
```

#### Unique Jobs

A job that implements `queue.JobWithUnique` is not pushed again while another copy with the same unique ID is pending or running:

```go
package jobs

import (
  "fmt"
  "time"
)

type SyncInvoice struct{}

func (r *SyncInvoice) Signature() string { return "sync_invoice" }

func (r *SyncInvoice) Handle(args ...any) error { return nil }

// UniqueID receives the values the job is dispatched with, as Handle does.
func (r *SyncInvoice) UniqueID(args ...any) string {
  return fmt.Sprint(args[0])
}

// UniqueFor bounds how long the lock is held at most.
func (r *SyncInvoice) UniqueFor() time.Duration { return time.Hour }
```

```go
// The second dispatch is skipped while the first one is pending or running.
facades.Queue().Job(&jobs.SyncInvoice{}, []queue.Arg{{Type: "int", Value: 42}}).Dispatch()
facades.Queue().Job(&jobs.SyncInvoice{}, []queue.Arg{{Type: "int", Value: 42}}).Dispatch()
```

`Dispatch` takes a cache lock and returns `nil` when the lock is already held. The lock is released when the job succeeds or fails for good, not while it waits for a retry. An empty unique ID makes the job unique by its signature alone.

Uniqueness needs a cache store shared by the dispatcher and the workers, such as Redis or the database. With a store local to each process, such as `memory`, every process takes its own lock. `DispatchSync` does not check uniqueness.

## Start Queue Server

The default queue worker will be run by the runner of queue service provider, if you want to start multiple queue workers with different configuration, you can create [a runner](../architecture-concepts/service-providers.md#runners) and add it to the `WithRunners` function in the `bootstrap/app.go` file:

```go
func Boot() contractsfoundation.Application {
  return foundation.Setup().
    WithConfig(config.Boot).
    WithRunners(func() []contractsfoundation.Runner {
      return []contractsfoundation.Runner{
        YourRunner,
      }
    }).
    Create()
}
```

You can check [the default queue runner](https://github.com/goravel/framework/blob/master/queue/runners.go) for reference.

::: tip
A container that runs only the worker can turn the other runners off. Set `app.disabled_runners` in `config/app.go`, for example to `[]string{"goravel:http", "goravel:grpc", "goravel:schedule", "goravel:telemetry"}`; see [Disabled Runners](../getting-started/configuration.md#disabled-runners).
:::

### Multiple Queues

A worker's `Queue` option is a comma-separated priority list. The worker reserves jobs from left to right:

```go
if err := facades.Queue().Worker(queue.Args{
  Connection: "database",
  Queue:      "high,default",
  Concurrent: 5,
  Tries:      3,
}).Run(); err != nil {
  panic(err)
}
```

This worker drains `high` before `default`, and records a failed job under the queue it came from. Dispatching with `OnQueue` still targets one queue. The first queue in the list remains the connection's default dispatch target.

### Push-Based Consumers

A platform that pushes messages to the application, such as AWS Lambda with an SQS event source mapping or a Pub/Sub push subscription, can run one reserved job with `Worker.Process`:

```go
worker := facades.Queue().Worker(queue.Args{Connection: "sqs", Queue: "jobs", Tries: 3})
released, err := worker.Process(ctx, reservedJob)
```

`Process` applies the same retry, chain, failed-job and delete semantics as `Run`. It returns `released = true` when the job did not finish and must stay in the queue. The integration package builds the `ReservedJob`; application code normally uses the worker loop.

## Worker And Connection Options

Two connection options decide how a worker recovers a job whose worker died, and how long a blocking receive waits. Both sit on the connection under `connections` in `config/queue.go`.

### Retry After A Crash

The `retry_after` option (default `60`, in seconds) is available on every connection and controls the crashed-worker reservation-expiry window. If a worker crashes while holding a job, its reservation expires after `retry_after` seconds and the job is recovered by other workers. It must exceed the maximum job runtime to avoid double-processing long-running jobs:

```go
"database": map[string]any{
    "driver":     "database",
    "connection": "sqlite",
    "queue":      "default",
    "concurrent": 5,
    // Reservation expiry for crashed workers; must exceed the maximum job runtime
    "retry_after": 60,
},
```

Custom drivers (including the Redis driver) read this option from each connection's config.

### Receive Timeout

The `timeout` option (default `5`, in seconds) bounds each blocking receive call on a batch-receive driver. Raise it when a batch driver waits longer than five seconds for a message:

```go
"redis": map[string]any{
    "driver":     "redis",
    "connection": "default",
    "queue":      "default",
    "concurrent": 1,
    // Seconds a single blocking receive may wait; defaults to 5.
    "timeout":    10,
},
```

An integer, a numeric string, a `json.Number` or a duration string such as `"10s"` is accepted. A missing or invalid value falls back to 5 seconds.

## Dispatching Jobs

Once you have written the job class, you can dispatch it using the `Dispatch` method on the job itself:

```go
package controllers

import (
  "github.com/goravel/framework/contracts/queue"
  "github.com/goravel/framework/contracts/http"

  "goravel/app/facades"
  "goravel/app/jobs"
)

type UserController struct {
}

func (r *UserController) Show(ctx http.Context) {
  err := facades.Queue().Job(&jobs.Test{}, []queue.Arg{}).Dispatch()
  if err != nil {
    // do something
  }
}
```

### Synchronous Dispatching

If you want to dispatch a job immediately (synchronously), you can use the `DispatchSync` method. When using this method, the job will not be queued and will be executed immediately within the current process:

```go
package controllers

import (
  "github.com/goravel/framework/contracts/queue"
  "github.com/goravel/framework/contracts/http"

  "goravel/app/facades"
  "goravel/app/jobs"
)

type UserController struct {
}

func (r *UserController) Show(ctx http.Context) {
  err := facades.Queue().Job(&jobs.Test{}, []queue.Arg{}).DispatchSync()
  if err != nil {
    // do something
  }
}
```

### Job Chaining

Job chaining allows you to specify a list of queued jobs to be executed in a specific order. If any job in the sequence fails, the rest of the jobs will not be executed. To run a queued job chain, you can use the `Chain` method provided by the `facades.Queue()`:

```go
err := facades.Queue().Chain([]queue.Jobs{
  {
    Job: &jobs.Test{},
    Args: []queue.Arg{
      {Type: "int", Value: 1},
    },
  },
  {
    Job: &jobs.Test1{},
    Args: []queue.Arg{
      {Type: "int", Value: 2},
    },
  },
}).Dispatch()
```

### Delayed Dispatching

If you would like to specify that a job should not be immediately processed by a queue worker, you may use the `Delay` method during job dispatch. For example, let's specify that a job should not be available for processing after 100 seconds of dispatching:

```go
err := facades.Queue().Job(&jobs.Test{}, []queue.Arg{}).Delay(time.Now().Add(100*time.Second)).Dispatch()
```

### Customizing The Queue & Connection

#### Dispatching To A Particular Queue

By pushing jobs to different queues, you may "categorize" your queued jobs and even prioritize how many workers you assign to various queues.

```go
err := facades.Queue().Job(&jobs.Test{}, []queue.Arg{}).OnQueue("processing").Dispatch()
```

#### Dispatching To A Particular Connection

If your application interacts with multiple queue connections, you can use the `OnConnection` method to specify the connection to which the task is pushed.

```go
err := facades.Queue().Job(&jobs.Test{}, []queue.Arg{}).OnConnection("sync").Dispatch()
```

You may chain the `OnConnection` and `OnQueue` methods together to specify the connection and the queue for a job:

```go
err := facades.Queue().Job(&jobs.Test{}, []queue.Arg{}).OnConnection("sync").OnQueue("processing").Dispatch()
```

## View Failed Jobs

You can use the `queue:failed` command to view failed jobs, this command will get the failed jobs from the `failed_jobs` table in the database:

```shell
go run . artisan queue:failed
```

## Retrying Failed Jobs

If a job fails during processing, you can use the `queue:retry` command to retry the job. Before retrying the job, you need to get the UUID of the job to be retried from the `failed_jobs` table in the database:

```shell
# Retry a single job
go run . artisan queue:retry 4427387e-c75a-4295-afb3-2f3d0e410494

# Retry multiple jobs
go run . artisan queue:retry 4427387e-c75a-4295-afb3-2f3d0e410494 eafdd963-a8b7-4aca-9421-b376ed9f4382

# Retry failed jobs for a specific connection
go run . artisan queue:retry --connection=redis

# Retry failed jobs for a specific queue
go run . artisan queue:retry --queue=processing

# Retry failed jobs for a specific connection and queue
go run . artisan queue:retry --connection=redis --queue=processing

# Retry all failed jobs
go run . artisan queue:retry all
```

## Testing

Use the Queue fake to record dispatched jobs instead of pushing them:

```go
func (s *ExampleTestSuite) TestInvoicePaidQueuesSync() {
  fake := facades.Queue().Fake()
  s.T().Cleanup(fake.Reset)

  err := facades.Queue().Job(&jobs.SyncInvoice{}, []queue.Arg{
    {Type: "int", Value: 42},
  }).Dispatch()
  s.NoError(err)

  s.True(fake.AssertPushed(&jobs.SyncInvoice{}))
  s.True(fake.AssertPushedOn("invoices", &jobs.SyncInvoice{}, func(p queue.Pushed) bool {
    return p.Args()[0].Value == 42
  }))
  s.True(fake.AssertPushedTimes(&jobs.SyncInvoice{}, 1))
}
```

`AssertPushed`, `AssertPushedOn`, `AssertPushedTimes` and `AssertNothingPushed` inspect the pushed jobs. `Pushed()` returns the records, and each `Pushed` exposes the connection, queue, delay, arguments and chain. Only the first job of a chain is checked; use `HasChain` to assert the jobs after it.

`DispatchSync` is not faked: it runs the job immediately, so use the real side effect or a separate assertion.

A fake records each job instead of pushing it, and `t.Cleanup(fake.Reset)` restores the real queue when the test ends.

## `queue.Arg.Type` Supported Types

```go
bool
int
int8
int16
int32
int64
uint
uint8
uint16
uint32
uint64
float32
float64
string
[]bool
[]int
[]int8
[]int16
[]int32
[]int64
[]uint
[]uint8
[]uint16
[]uint32
[]uint64
[]float32
[]float64
[]string
```
