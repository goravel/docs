# 通知

[[toc]]

## 简介

通知是一条交给 Goravel 投递的消息。通知类描述这条消息，并列出它经过的通道；可通知对象（通常是你的某个模型）为每个通道提供地址。`facades.Notification()` 是发送入口。

## 安装

通知在 `goravel/goravel` 应用中默认已安装，可以直接使用。`goravel/goravel-lite` 未包含它，请使用 `package:install` 命令安装通知 facade：

```shell
go run . artisan package:install Notification
```

### 数据库表

使用 `database` 通道前，需要一个 `notifications` 表来存储通知。使用 `notifications:table` 命令生成迁移：

```shell
go run . artisan notifications:table
```

这会在 `database/migrations` 中创建 `<timestamp>_create_notifications_table.go` 迁移，并自动注册到 `bootstrap/migrations.go`。然后运行迁移：

```shell
go run . artisan migrate
```

## 生成通知

默认情况下，所有通知都存储在 `app/notifications` 目录。如果该目录不存在，运行 `make:notification` Artisan 命令时会自动创建：

```shell
go run . artisan make:notification OrderShipped
go run . artisan make:notification user/OrderShipped
```

该命令会生成一个邮件通道通知，包含 `Via` 方法和 `ToMail` 方法：

```go
package notifications

import (
  "github.com/goravel/framework/contracts/notification"
  "github.com/goravel/framework/notification/mail"
)

type OrderShipped struct {
  OrderID string
}

func NewOrderShipped(orderID string) *OrderShipped {
  return &OrderShipped{OrderID: orderID}
}

func (r *OrderShipped) Via(notifiable notification.Notifiable) []string {
  return []string{notification.ChannelMail}
}

func (r *OrderShipped) ToMail(notifiable notification.Notifiable) notification.MailMessage {
  return mail.NewMessage().
    Subject("Order " + r.OrderID + " has shipped").
    Html("<p>Order " + r.OrderID + " has shipped.</p>").
    Build()
}
```

要生成数据库通道通知，传入 `--database` 标志：

```shell
go run . artisan make:notification OrderProcessed --database
```

## 通知结构

通知是一个 struct，携带构建消息所需的数据。唯一必需的方法是 `Via`，它返回通知应投递到的通道列表：

```go
package notifications

import (
  "github.com/goravel/framework/contracts/notification"
)

func (r *OrderShipped) Via(notifiable notification.Notifiable) []string {
  return []string{notification.ChannelMail, notification.ChannelDatabase}
}
```

根据返回的通道，通知必须实现对应的数据方法：

| 通道       | 接口                                                               | 方法                                                                  | 收件人看到什么             |
| ---------- | ------------------------------------------------------------------ | --------------------------------------------------------------------- | -------------------------- |
| `mail`     | `MailableNotification`                                             | `ToMail(notifiable notification.Notifiable) notification.MailMessage` | 邮箱里的一封邮件           |
| `database` | `DatabaseNotification`                                             | `ToDatabase(notifiable notification.Notifiable) map[string]any`       | 应用读回的通知列表中的一行 |
| `slack`    | `github.com/goravel/slack/contracts` 中的 `contracts.Notification` | `ToSlack(notifiable notification.Notifiable) contracts.Message`       | Slack 频道或私信中的消息   |
| 自定义     | —                                                                  | 由你的[自定义通道](#自定义通道)实现定义                               | 该通道发送的内容           |

`slack` 通道来自 [Slack 扩展包](https://github.com/goravel/slack)。其接口定义在 `github.com/goravel/slack/contracts`。

## 发送通知

### 使用 Notifiable 接口

每条通知都发送给一个*可通知对象*——通常是你的某个模型。要让模型可通知，实现 `Notifiable` 接口。对于内置通道，实现带类型的路由接口——`MailRoutable` 的 `RouteNotificationForMail` 和 `DatabaseRoutable` 的 `RouteNotificationForDatabase`——它们优先于通用的 `RouteNotificationFor` 方法。`RouteNotificationFor` 仍是回退方式，也是自定义通道解析地址的方式：

```go
package models

import (
  "strconv"

  "github.com/goravel/framework/contracts/notification"
)

type User struct {
  ID   uint
  Mail string
  Name string
}

// RouteNotificationForMail implements contracts/notification.MailRoutable:
// the type-safe mail delivery route, preferred over RouteNotificationFor.
func (r *User) RouteNotificationForMail(notification notification.Notification) map[string]string {
  return map[string]string{r.Mail: r.Name}
}

// RouteNotificationForDatabase implements contracts/notification.DatabaseRoutable:
// the type-safe database delivery route, preferred over RouteNotificationFor.
func (r *User) RouteNotificationForDatabase() string {
  return strconv.FormatUint(uint64(r.ID), 10)
}

// RouteNotificationFor resolves the delivery address per channel. The built-in
// mail and database channels resolve via the typed interfaces above, so no
// route is left to match on the channel name here.
func (r *User) RouteNotificationFor(channel string) any {
  return nil
}
```

地址类型因通道而异：

| 通道       | 接受的类型                                                                       |
| ---------- | -------------------------------------------------------------------------------- |
| `mail`     | `string`（单个地址）、`[]string`（多个地址）、`map[string]string`（地址 → 名称） |
| `database` | `string`（模型主键；数字 ID 会自动转换）                                         |
| `slack`    | `string`（频道名，如 `#general`，或私信用户 ID）                                 |
| 自定义     | 你的[自定义通道](#自定义通道)能理解的任意类型                                    |

`RouteNotificationForMail` 直接返回 `map[string]string` 的地址 → 名称映射，`RouteNotificationForDatabase` 返回字符串形式的主键，因此带类型的路由不会让地址格式出现偏差。

然后使用 `facades.Notification().Send()` 发送通知：

```go
package controllers

import (
  "github.com/goravel/framework/contracts/http"

  "goravel/app/facades"
  "goravel/app/models"
  "goravel/app/notifications"
)

func (c *OrderController) Ship(ctx http.Context) http.Response {
  var user models.User

  if err := facades.Orm().Query().Find(&user, 1); err != nil {
    return ctx.Response().String(http.StatusInternalServerError, err.Error())
  }

  if err := facades.Notification().Send(user, notifications.NewOrderShipped("12345")); err != nil {
    return ctx.Response().String(http.StatusInternalServerError, err.Error())
  }

  return ctx.Response().Success().Json(http.Json{"message": "shipped"})
}
```

### 使用 Route 方法

当接收者不是你的模型——你只有一个邮箱地址或 ID——可以跳过可通知对象，使用 `Route` 直接传入投递地址。它返回一个按需可通知对象，可以继续链式添加路由，然后用 `Notify` 发送：

```go
package controllers

import (
  "github.com/goravel/framework/contracts/notification"

  "goravel/app/facades"
  "goravel/app/notifications"
)

func SendWelcome() error {
  err := facades.Notification().Route(notification.ChannelMail, "example@example.com").Notify(notifications.NewWelcome("Bowen"))
  if err != nil {
    return err
  }

  // Chain routes for multiple channels.
  return facades.Notification().
    Route(notification.ChannelDatabase, "123").
    Route(notification.ChannelMail, "example@example.com").
    Notify(notifications.NewWelcome("Bowen"))
}
```

### Send 与 SendNow

`Send` 通过 `Via` 返回的通道投递。如果通知实现了 `ShouldQueue`，投递会作为排队任务调度，而不是内联执行；否则它在当前请求中同步运行。`SendNow` 总是同步投递，即使是 `ShouldQueue` 通知也会绕过队列：

```go
package controllers

import (
  "github.com/goravel/framework/contracts/notification"

  "goravel/app/facades"
  "goravel/app/models"
  "goravel/app/notifications"
)

func Deliver() error {
  var user models.User

  // Runs inline (or via the queue if OrderProcessed implements ShouldQueue).
  if err := facades.Notification().Send(user, notifications.NewOrderProcessed("12345")); err != nil {
    return err
  }

  // Always delivers synchronously, never queued.
  if err := facades.Notification().SendNow(user, notifications.NewOrderProcessed("12345")); err != nil {
    return err
  }

  // On-demand equivalents.
  return facades.Notification().Route(notification.ChannelDatabase, "123").NotifyNow(notifications.NewWelcome("Bowen"))
}
```

### 通过队列发送通知

实现了 `ShouldQueue` 的通知由工作器投递，而不是由发送它的请求投递。添加 `OnQueue` 和 `OnConnection` 指定落点；任一方法返回 `""` 时保持默认队列和连接：

```go
package notifications

import (
  "github.com/goravel/framework/contracts/notification"
)

type OrderProcessed struct {
  OrderID string
}

// Via returns the channels this notification should be sent through.
func (r *OrderProcessed) Via(notifiable notification.Notifiable) []string {
  return []string{notification.ChannelDatabase}
}

func (r *OrderProcessed) ToDatabase(notifiable notification.Notifiable) map[string]any {
  return map[string]any{"order_id": r.OrderID}
}

// ShouldQueue marks this notification for queued dispatch.
func (r *OrderProcessed) OnQueue() string      { return "notifications" }
func (r *OrderProcessed) OnConnection() string { return "database" }
```

未声明重试策略（没有 `Tries`，或 `Tries` 返回 `0`）的排队通知不再是只尝试一次：它回退到队列工作器的 `Tries` 配置（`facades.Queue().Worker(queue.Args{Tries: ...})`），尝试次数由工作器决定。声明的 `Backoff` 在每次重试时都会生效——包括由工作器驱动的重试——最后一个值重复。通知自身声明的 `Tries` 仍然覆盖工作器的配置。

## 邮件通知

当通知的 `Via` 返回 `mail` 时，实现 `MailableNotification` 并提供 `ToMail` 方法，用 `notification.MailMessage` 构建要发送的邮件。使用 `github.com/goravel/framework/notification/mail` 包中的流式 `mail.NewMessage()` 构建器：

```go
package notifications

import (
  "github.com/goravel/framework/contracts/notification"
  "github.com/goravel/framework/notification/mail"
)

func (r *OrderShipped) ToMail(notifiable notification.Notifiable) notification.MailMessage {
  return mail.NewMessage().
    Subject("Order " + r.OrderID + " has shipped").
    Html("<p>Order " + r.OrderID + " has shipped.</p>").
    Text("Order " + r.OrderID + " has shipped.").
    Build()
}
```

构建器支持以下方法：

| 方法                         | 描述                                             |
| ---------------------------- | ------------------------------------------------ |
| `Subject(subject string)`    | 邮件主题；默认为通知类型名                       |
| `To(addresses ...string)`    | 覆盖收件人；未设置时从 `MailRoutable.RouteNotificationForMail`（回退到 `RouteNotificationFor`）解析，保留地址 → 名称映射 |
| `From(address string)`       | 覆盖发件人；为空时使用全局 `mail.from` 配置       |
| `ReplyTo(address string)`    | 设置 `Reply-To` 头                               |
| `Html(html string)`          | 设置 HTML 正文                                   |
| `Text(text string)`          | 设置纯文本正文                                   |
| `HtmlView(view string, with map[string]any)` | 从[模板](mail.md#使用模板)渲染 HTML 正文 |
| `TextView(view string, with map[string]any)` | 从[模板](mail.md#使用模板)渲染纯文本正文 |
| `Attach(paths ...string)`    | 按绝对路径附加文件                               |
| `Header(key, value string)`  | 添加任意邮件头                                   |
| `Build()`                    | 返回构建完成的 `MailMessage`                     |

### 路由邮件通知

优先在可通知对象上实现 `MailRoutable` 接口。它的 `RouteNotificationForMail` 返回地址 → 名称的 `map[string]string`，并优先于 `RouteNotificationFor`：

```go
package models

import (
  "github.com/goravel/framework/contracts/notification"

  "goravel/app/notifications"
)

func (r *User) RouteNotificationForMail(notification notification.Notification) map[string]string {
  if _, ok := notification.(*notifications.OrderShipped); ok {
    return map[string]string{"shipments@example.com": "Shipments"}
  }

  return map[string]string{r.Mail: r.Name}
}
```

`RouteNotificationForMail` 返回空结果本身不是错误：邮件通道会回退到 `RouteNotificationFor(notification.ChannelMail)`，它接受单个 `string` 地址、多个 `[]string` 地址，或地址 → 名称的 `map[string]string`：

```go
package models

import (
  "github.com/goravel/framework/contracts/notification"
)

func (r *User) RouteNotificationFor(channel string) any {
  if channel == notification.ChannelMail {
    return map[string]string{"example@example.com": "Bowen"}
  }

  return nil
}
```

如果两者都返回空，发送会失败并返回 `NotificationMailEmptyRoute` 错误。

## 数据库通知

对于 `database` 通道，实现 `DatabaseNotification` 并从 `ToDatabase` 返回要持久化的数据。Goravel 会对返回的 map 进行 JSON 编码，并存入 `notifications` 表的 `data` 列：

```go
func (r *OrderProcessed) ToDatabase(notifiable notification.Notifiable) map[string]any {
  return map[string]any{
    "order_id": r.OrderID,
  }
}
```

`notifications` 表包含以下列：

| 列名              | 类型        | 描述                                         |
| ----------------- | ----------- | -------------------------------------------- |
| `id`              | `string(36)`| 主键；默认为 UUID，实现 `ID()` 时使用其返回值 |
| `type`            | `string`    | 通知的类型名                                 |
| `notifiable_type` | `string`    | 可通知对象的类型名                           |
| `notifiable_id`   | `string`    | `RouteNotificationForDatabase` 返回的投递地址（回退到 `RouteNotificationFor`） |
| `data`            | `text`      | `ToDatabase` 返回的 JSON 编码数据            |
| `read_at`         | `timestamp` | 可空；标记通知已读                           |
| `created_at` / `updated_at` | `timestamp` | 时间戳                               |

### 路由数据库通知

优先在可通知对象上实现 `DatabaseRoutable` 接口。它的 `RouteNotificationForDatabase` 优先于 `RouteNotificationFor`，并返回字符串形式的可通知对象主键：

```go
package models

import (
  "strconv"

  "github.com/goravel/framework/contracts/notification"
)

// RouteNotificationForDatabase implements contracts/notification.DatabaseRoutable:
// the type-safe database delivery route, preferred over RouteNotificationFor.
func (r *User) RouteNotificationForDatabase() string {
  return strconv.FormatUint(uint64(r.ID), 10)
}
```

`RouteNotificationForDatabase` 返回空结果本身不是错误：数据库通道会回退到 `RouteNotificationFor(notification.ChannelDatabase)`，它接受字符串形式的主键（数字 ID 会自动转换）：

```go
package models

import (
  "github.com/goravel/framework/contracts/notification"
)

func (r *User) RouteNotificationFor(channel string) any {
  if channel == notification.ChannelDatabase {
    return r.ID
  }

  return nil
}
```

如果两者都返回空，发送会失败并返回 `NotificationDatabaseEmptyRoute` 错误。

### 获取通知

使用[查询构建器](../database/queries.md)直接查询 `notifications` 表来获取用户的通知：

```go
package models

import (
  "time"
)

type Notification struct {
  ID        string     `gorm:"primaryKey;column:id"`
  Type      string     `gorm:"column:type"`
  Data      string     `gorm:"column:data"`
  ReadAt    *time.Time `gorm:"column:read_at"`
  CreatedAt time.Time  `gorm:"column:created_at"`
}

func (Notification) TableName() string { return "notifications" }
```

```go
package controllers

import (
  "github.com/goravel/framework/contracts/http"

  "goravel/app/facades"
  "goravel/app/models"
)

func (c *UserController) Notifications(ctx http.Context) http.Response {
  var notifications []models.Notification

  if err := facades.Orm().Query().Where("notifiable_id", userID).Find(&notifications); err != nil {
    return ctx.Response().String(http.StatusInternalServerError, err.Error())
  }

  return ctx.Response().Success().Json(http.Json{"notifications": notifications})
}
```

### 已读状态与未读数

`read_at` 列保存已读状态，框架没有替你写入它的方法。通过模型更新该行：

```go
// app/http/controllers/notification_controller.go
package controllers

import (
  "time"

  "github.com/goravel/framework/contracts/http"

  "goravel/app/facades"
  "goravel/app/models"
)

func (c *NotificationController) MarkRead(ctx http.Context) http.Response {
  if _, err := facades.Orm().Query().Model(&models.Notification{}).
    Where("id", ctx.Request().Input("id")).
    Update(map[string]any{"read_at": time.Now()}); err != nil {
    return ctx.Response().String(http.StatusInternalServerError, err.Error())
  }

  return ctx.Response().Success().Json(http.Json{"message": "read"})
}
```

未读数徽标用 `WhereNull` 和 `Count` 在同一个表上取得：

```go
// app/http/controllers/notification_controller.go
func (c *NotificationController) Unread(ctx http.Context) http.Response {
  userID := ctx.Request().Input("user_id")

  count, err := facades.Orm().Query().Model(&models.Notification{}).
    Where("notifiable_id", userID).
    WhereNull("read_at").
    Count()
  if err != nil {
    return ctx.Response().String(http.StatusInternalServerError, err.Error())
  }

  return ctx.Response().Success().Json(http.Json{"unread": count})
}
```

## 自定义通道

Slack 请使用 [Slack 扩展包](https://github.com/goravel/slack)。它提供 `slack` 通道、`ToSlack` 接口和 `RouteNotificationForSlack` 路由，并通过 Slack Web API 发送消息。

当内置的 `mail` 和 `database` 通道不满足需求时——短信、推送等——自己实现 `Channel` 接口并通过 `Extend` 注册：

```go
package channels

import (
  "github.com/goravel/framework/contracts/notification"
)

type SmsChannel struct{}

func (r *SmsChannel) Name() string { return "sms" }

func (r *SmsChannel) Send(notifiable notification.Notifiable, n notification.Notification) error {
  phone := notifiable.RouteNotificationFor("sms")
  // send the SMS...

  return nil
}
```

在管理器上注册通道，通常在[服务提供者](../architecture-concepts/service-providers.md)的 `Register` 方法中或启动时：

```go
facades.Notification().Extend(&channels.SmsChannel{})
```

然后从通知的 `Via` 方法返回通道名：

```go
func (r *OrderShipped) Via(notifiable notification.Notifiable) []string {
  return []string{"sms"}
}
```

### 可排队的自定义通道

要让自定义通道支持[排队通知](#通过队列发送通知)，实现 `ResolvableChannel` 接口。它把投递拆分为 `Resolve`——在实时值仍在作用域内时，把接收者路由和通道消息数据捕获为普通 JSON 数据——和 `Deliver`，后者只使用这些普通数据发送。这样排队调度任务可以被 `database`、`redis` 等持久化队列驱动完整序列化：

```go
package channels

import (
  "encoding/json"

  "github.com/spf13/cast"

  "github.com/goravel/framework/contracts/notification"
)

type SmsChannel struct{}

func (r *SmsChannel) Name() string { return "sms" }

func (r *SmsChannel) Send(notifiable notification.Notifiable, n notification.Notification) error {
  route, payload, err := r.Resolve(notifiable, n)
  if err != nil {
    return err
  }

  return r.Deliver(route, payload)
}

func (r *SmsChannel) Resolve(notifiable notification.Notifiable, n notification.Notification) (route string, payload []byte, err error) {
  route = cast.ToString(notifiable.RouteNotificationFor("sms"))
  payload, err = json.Marshal(map[string]any{"message": "your order has shipped"})

  return route, payload, err
}

func (r *SmsChannel) Deliver(route string, payload []byte) error {
  // send the SMS using only the plain data...
  return nil
}
```

向未注册的通道名发送会返回 `NotificationChannelNotFound` 错误，把未实现 `ResolvableChannel` 的通道加入队列会返回 `NotificationChannelNotQueueable` 错误。

## 可选接口

这些接口都可以和 `Via` 一起放在通知类上。每个只改变投递的一个细节，不实现时保持前面描述的行为。

| 接口                                 | 方法                                                      | 用途                                                                                 |
| ------------------------------------ | --------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `NotificationWithID`                 | `ID() string`                                             | 通知的自定义 ID（数据库通道使用）；默认为 UUID                                      |
| `NotificationWithShouldSend`         | `ShouldSend(notifiable notification.Notifiable, channel string) bool` | 返回 `false` 时跳过该通道的投递                                        |
| `NotificationWithAfterSending`       | `AfterSending(notifiable notification.Notifiable, channel string) error` | 通道成功投递后运行钩子                                            |
| `NotificationWithDatabaseConnection` | `DatabaseConnection() string`                             | 通知记录应存储的数据库连接；`""` 表示默认连接                                        |
| `ShouldQueue`                        | `OnQueue() string`, `OnConnection() string`               | 把通知加入队列而不是同步发送                                                         |
| `NotificationWithTries`              | `Tries(channel string) int`                               | 指定通道的最大尝试次数；`0`（或未实现）表示未声明重试策略，使用队列工作器的 `Tries` 配置 |
| `NotificationWithBackoff`            | `Backoff(channel string) []time.Duration`                 | 指定通道每次重试前的延迟，按顺序使用，最后一个值重复。适用于每次重试，无论上限来自通知自己的 `Tries` 还是队列工作器的 `Tries` |

`ShouldQueue`、`NotificationWithTries` 和 `NotificationWithBackoff` 只影响排队投递，[通过队列发送通知](#通过队列发送通知)展示了它们生效的位置。

```go
// A custom ID used as the notifications table primary key.
func (r *Welcome) ID() string {
  return "welcome-notification"
}

// Skip delivery for the given channel when returning false.
func (r *OrderShipped) ShouldSend(notifiable notification.Notifiable, channel string) bool {
  return r.OrderID != ""
}

// Run a hook after a successful channel delivery.
func (r *OrderShipped) AfterSending(notifiable notification.Notifiable, channel string) error {
  return nil
}

// Store the notification on a non-default connection.
func (r *OrderProcessed) DatabaseConnection() string {
  return "reporting"
}

// Cap queued delivery attempts for the channel at 3.
func (r *OrderProcessed) Tries(channel string) int {
  return 3
}

// Wait 10s then 30s between attempts; the last value repeats.
func (r *OrderProcessed) Backoff(channel string) []time.Duration {
  return []time.Duration{10 * time.Second, 30 * time.Second}
}
```

## 测试

使用通知伪对象记录通知，而不是真正发送：

```go
func (s *ExampleTestSuite) TestInvoicePaidNotification() {
  fake := facades.Notification().Fake()
  s.T().Cleanup(fake.Reset)

  err := facades.Notification().Send(user, notifications.NewInvoicePaid("123"))
  s.NoError(err)

  s.True(fake.AssertSentTo(user, (*notifications.InvoicePaid)(nil), func(sent notification.Sent) bool {
    return sent.HasChannel(notification.ChannelMail)
  }))
  s.True(fake.AssertSentTimes((*notifications.InvoicePaid)(nil), 1))
}
```

`AssertSentTo`、`AssertNotSentTo`、`AssertSentOnDemand`、`AssertSentTimes`、`AssertCount` 和 `AssertNothingSent` 覆盖常见情况。每条记录的 `Sent` 会报告通道、通知对象、接收者，以及本应是否排队。接收者按类型匹配；实现 `DatabaseRoutable` 时还会按路由匹配。

伪对象记录每条通知而不真正发送，`t.Cleanup(fake.Reset)` 在测试结束时恢复真实发送器。
