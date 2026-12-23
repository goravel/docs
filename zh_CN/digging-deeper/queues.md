# 队列

## 简介

在构建 Web 应用程序时，你可能需要执行一些比较耗时的任务（例如解析和存储上传的 CSV 文件）。 Goravel 可以让你轻松地创建可在后台排队处理的任务。 通过将耗时的任务移到队列中，你的应用程序可以以超快的速度响应 Web 请求，并为客户提供更好的用户体验。 我们使用 `facades.Queue()` 实现这些功能。

### 连接 Vs  队列

在开始使用 Goravel 队列之前，理解「连接」和「队列」之间的区别非常重要。 在 `config/queue.go` 配置文件中，有一个 `connections` 配置选项。 此选项定义到后端服务（如 Redis）的特定连接。 然而，任何给定的队列连接都可能有多个「队列」，这些「队列」可能被认为是不同的堆栈或成堆的排队任务。

请注意，`config/queue.go` 文件中的每个连接配置示例都包含一个 `queue` 属性。  这是将任务发送到给定连接时将被分配到的默认队列。 换句话说，如果你没有显式地定义任务应该被发送到哪个队列，那么该任务将被放置在 `queue` 定义的队列上。

```go
// 这个任务将被推送到默认队列
err := facades.Queue().Job(&jobs.Test{}, []queue.Arg{
  {Type: "int", Value: 1},
}).Dispatch()

// 这个任务将被推送到 "emails" 队列
err := facades.Queue().Job(&jobs.Test{}, []queue.Arg{
  {Type: "int", Value: 1},
}).OnQueue("emails").Dispatch()
```

## 驱动

队列配置文件存储在 `config/queue.go` 中，可以在配置文件中设置不同的队列驱动。

根据任务应在哪里运行来选择驱动：

- `sync` 在当前进程中直接执行任务，适合测试和本地运行。
- `database` 把任务放在应用已有的 SQL 数据库中，不需要额外服务。
- [Redis 扩展包](https://github.com/goravel/redis)用于吞吐量，当任务量超出数据库表的能力时使用。
- [Kafka 扩展包](https://github.com/goravel/kafka)在 Kafka 上运行任务，并批量接收消息。

### 同步驱动

同步驱动是默认的驱动，它不会将任务推送到队列中，而是直接在当前进程中执行。

### 数据库驱动

为使用 `database` 驱动，需要先创建一个数据库表来存储任务：[20210101000001_create_jobs_table.go](https://github.com/goravel/goravel/blob/master/database/migrations/20210101000001_create_jobs_table.go)。 该迁移文件默认在 `database/migrations` 目录下。

### 自定义驱动

如果当前驱动无法满足需求，你可以自定义驱动。 需要实现 `contracts/queue/driver.go` 中的 [Driver](https://github.com/goravel/framework/blob/master/contracts/queue/driver.go#L14) 接口。

官方实现有 [Redis 驱动](https://github.com/goravel/redis) 和 [Kafka 驱动](https://github.com/goravel/kafka)，实现自定义驱动时可以参考。

自定义驱动实现后，可以添加配置到 `config/queue.go` 中：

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

### 批量接收驱动

对于高吞吐量场景（如 Kafka、RabbitMQ 消费者通道），你可以选择实现 `DriverWithReceive` 接口以启用带阻塞语义的批量消息消费。当驱动实现了该接口时，队列工作器会自动使用 `Receive` 而非 `Pop`，从而减少轮询开销并提高吞吐量：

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

当 `Receive` 可用时，工作器会运行一个阻塞的批量循环，每次调用有 5 秒超时，并在出错或空批次时使用指数退避（100ms–3.2s）。`context.Context` 会在工作器关闭时取消，确保干净的终止。

## 创建任务

### 生成任务类

默认情况下，应用程序的所有的任务都被存储在了 `app/jobs` 目录中。 如果 `app/jobs` 目录不存在，当你运行 `make:job` Artisan 命令时，将会自动创建该目录：

```shell
go run . artisan make:job ProcessPodcast
go run . artisan make:job user/ProcessPodcast
```

### 注册任务

通过 `make:job` 创建的新任务将自动注册到 `bootstrap/jobs.go::Jobs()` 函数中，并且该函数将由 `WithJobs` 调用。 如果你自行创建任务文件，则需要手动注册。

```go
func Boot() contractsfoundation.Application {
	return foundation.Setup().
		WithJobs(Jobs).
		WithConfig(config.Boot).
		Create()
}
```

### 类结构

任务类非常简单，包含 `Signature`, `Handle` 方法。 `Signature` 是任务类的唯一标识，`Handle` 在队列处理任务时将会被调用。 在调用任务时传入的 `[]queue.Arg{}` 将会被传入 `Handle` 中：

```go
package jobs

type ProcessPodcast struct {
}

// Signature The name and signature of the job.
func (r *ProcessPodcast) Signature() string {
  return "process_podcast"
}

// Handle Execute the job.
func (r *ProcessPodcast) Handle(args ...interface{}) error {
  return nil
}
```

#### 任务重试

任务类支持一个可选的 `ShouldRetry(err error, attempt, maxTries int) (retryable bool, delay time.Duration)` 方法，用于控制任务重试。实现它的任务失败时，队列工作器会把任务**释放**回队列，而不是立即在内存中重试。尝试次数会随预留一起持久化，因此重试可以跨工作器重启、遵守释放延迟，并可由任意工作器接手。

- `retryable = true` — 任务被释放回队列，在 `delay` 后再次运行，尝试次数保留。
- `retryable = false` — 任务被标记为失败并记录到 `failed_jobs` 表。
- `maxTries` — 队列工作器配置的 `Tries`（`Worker(args)` 的 `queue.Args.Tries`，或 无参数 `Worker()` 的 `1`）。没有自己重试策略的任务会使用它；有自己的策略的任务通常会忽略它。

```go
// ShouldRetry determines if the job should be retried based on the error.
func (r *ProcessPodcast) ShouldRetry(err error, attempt, maxTries int) (retryable bool, delay time.Duration) {
  return true, 10 * time.Second
}
```

例如，下面的任务在前两次尝试中失败，第三次成功。它忽略 `maxTries`，因为它声明了自己的重试策略：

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

#### 唯一任务

实现 `queue.JobWithUnique` 的任务在具有相同唯一 ID 的副本等待或运行时不会被再次推送：

```go
package jobs

import (
  "fmt"
  "time"
)

type SyncInvoice struct{}

func (r *SyncInvoice) Signature() string { return "sync_invoice" }

func (r *SyncInvoice) Handle(args ...any) error { return nil }

// UniqueID 接收任务调度时的值，与 Handle 相同。
func (r *SyncInvoice) UniqueID(args ...any) string {
  return fmt.Sprint(args[0])
}

// UniqueFor 限制锁最多持有多久。
func (r *SyncInvoice) UniqueFor() time.Duration { return time.Hour }
```

```go
// 第一个任务等待或运行时，第二次调度会被跳过。
facades.Queue().Job(&jobs.SyncInvoice{}, []queue.Arg{{Type: "int", Value: 42}}).Dispatch()
facades.Queue().Job(&jobs.SyncInvoice{}, []queue.Arg{{Type: "int", Value: 42}}).Dispatch()
```

`Dispatch` 会获取缓存锁，锁已被持有时返回 `nil`。锁在任务成功或最终失败时释放，等待重试期间不会释放。空唯一 ID 表示仅按签名保持唯一。

唯一性需要一个由调度方和工作器共享的缓存存储，例如 Redis 或数据库。使用 `memory` 这样每个进程独立的存储时，每个进程会获取自己的锁。`DispatchSync` 不检查唯一性。

## 启动队列服务器

默认队列将由队列服务提供者的 runner 启动，如果你想启动多个具有不同配置的队列工作器，可以创建一个[runner](../architecture-concepts/service-providers.md#runners)并将其添加到 `bootstrap/app.go` 文件中的 `WithRunners` 函数：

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

你可以参考[默认队列 runner](https://github.com/goravel/framework/blob/master/queue/runners.go)。

::: tip
只运行工作器的容器可以关掉其他 runner。在 `config/app.go` 中设置 `app.disabled_runners`，例如 `[]string{"goravel:http", "goravel:grpc", "goravel:schedule", "goravel:telemetry"}`；参见[禁用 Runners](../getting-started/configuration.md#禁用-runners)。
:::

### 多个队列

工作器的 `Queue` 选项是逗号分隔的优先级列表。工作器从左到右预留任务：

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

该工作器会先消费完 `high`，再消费 `default`，失败的任务会记录在它来自的队列下。使用 `OnQueue` 调度仍然只指定一个队列。列表中的第一个队列仍然是连接的默认调度目标。

### 推送式消费者

由平台向应用推送消息的场景，例如 AWS Lambda 的 SQS 事件源映射或 Pub/Sub 推送订阅，可以用 `Worker.Process` 运行一个预留任务：

```go
worker := facades.Queue().Worker(queue.Args{Connection: "sqs", Queue: "jobs", Tries: 3})
released, err := worker.Process(ctx, reservedJob)
```

`Process` 应用与 `Run` 相同的重试、任务链、失败任务和删除语义。任务未完成且必须留在队列中时，它返回 `released = true`。`ReservedJob` 由集成包构建；应用代码通常使用工作器循环。

## Worker 与连接选项

有两个连接选项决定工作器如何恢复已中断的任务，以及阻塞接收要等待多久。它们都位于 `config/queue.go` 中 `connections` 下的连接配置里。

### 崩溃后的重试

`retry_after`（默认 `60`，单位秒）在每个连接上可用，用于控制工作器崩溃后的预留过期时间。如果工作器在持有任务时崩溃，它的预留会在 `retry_after` 秒后过期，任务会被其他工作器恢复。该值必须大于任务的最大运行时间，以避免长时间运行的任务被重复处理：

```go
"database": map[string]any{
    "driver":     "database",
    "connection": "sqlite",
    "queue":      "default",
    "concurrent": 5,
    // 崩溃工作器的预留过期时间；必须大于任务的最大运行时间
    "retry_after": 60,
},
```

自定义驱动（包括 Redis 驱动）会从每个连接的配置中读取该选项。

### 接收超时

`timeout`（默认 `5`，单位秒）限制批量接收驱动每次阻塞接收调用的时间。当驱动等待消息超过五秒时，可以调大该值：

```go
"redis": map[string]any{
    "driver":     "redis",
    "connection": "default",
    "queue":      "default",
    "concurrent": 1,
    // 单次阻塞接收最多等待的秒数；默认为 5。
    "timeout":    10,
},
```

该值可以是整数、数字字符串、`json.Number` 或 `"10s"` 这样的时长字符串。缺失或无效的值会回退到 5 秒。

## 调度任务

一旦写好了任务类，你可以使用任务本身的 `Dispatch` 方法来调度它：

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

### 同步调度

如果你想立即（同步）调度任务，你可以使用 `DispatchSync` 方法。 使用此方法时，任务不会排队，会在当前进程内立即执行：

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

### 任务链

任务链允许你指定一组按顺序运行的排队任务。 如果序列中的一个任务失败，其余的任务将不会运行。 要执行一个排队的任务链，你可以使用 `facades.Queue()` 提供的 `Chain` 方法：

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

### 延迟调度

如果你想指定任务不应立即被队列处理，你可以在调度任务时使用 `Delay` 方法。 例如，让我们指定一个任务在分派 100 秒后处理：

```go
err := facades.Queue().Job(&jobs.Test{}, []queue.Arg{}).Delay(time.Now().Add(100*time.Second)).Dispatch()
```

### 自定义队列 & 连接

#### 分派到特定队列

通过将任务推送到不同的队列，你可以对排队的任务进行「分类」，甚至可以优先考虑分配给各个队列的 worker 数量。

```go
err := facades.Queue().Job(&jobs.Test{}, []queue.Arg{}).OnQueue("processing").Dispatch()
```

#### 调度到特定连接

如果你的应用程序与多个队列连接交互，你可以使用 `OnConnection` 方法指定将任务推送到哪个连接：

```go
err := facades.Queue().Job(&jobs.Test{}, []queue.Arg{}).OnConnection("sync").Dispatch()
```

你可以将 `OnConnection` 和 `OnQueue` 方法链接在一起，以指定任务的连接和队列：

```go
err := facades.Queue().Job(&jobs.Test{}, []queue.Arg{}).OnConnection("sync").OnQueue("processing").Dispatch()
```

## 获取失败任务

你可以使用 `queue:failed` 命令来获取失败任务，该命令会从数据库 `failed_jobs` 表中获取失败任务：

```shell
go run . artisan queue:failed
```

## 重试失败任务

如果任务在处理过程中失败，你可以使用 `queue:retry` 命令来重试该任务。 在重试任务前请先从数据库 `failed_jobs` 表中获取要重试的任务 UUID：

```shell
# 重试单个任务
go run . artisan queue:retry 4427387e-c75a-4295-afb3-2f3d0e410494

# 重试多个任务
go run . artisan queue:retry 4427387e-c75a-4295-afb3-2f3d0e410494 eafdd963-a8b7-4aca-9421-b376ed9f4382

# 重试指定连接的失败任务
go run . artisan queue:retry --connection=redis

# 重试指定队列的失败任务
go run . artisan queue:retry --queue=processing

# 重试指定连接和队列的失败任务
go run . artisan queue:retry --connection=redis --queue=processing

# 重试所有失败任务
go run . artisan queue:retry all
```

## 测试

使用队列伪对象记录已调度的任务，而不是真正推送：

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

`AssertPushed`、`AssertPushedOn`、`AssertPushedTimes` 和 `AssertNothingPushed` 用于检查推送的任务。`Pushed()` 返回记录，每个 `Pushed` 暴露连接、队列、延迟、参数和任务链。任务链只检查第一个任务；使用 `HasChain` 断言其后的任务。

`DispatchSync` 不会被伪装：它会立即运行任务，因此应断言真实副作用或单独断言。

伪对象记录每个任务而不真正推送，`t.Cleanup(fake.Reset)` 在测试结束时恢复真实队列。

## `queue.Arg.Type` 支持的类型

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
