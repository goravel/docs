# Notifications

[[toc]]

## Introduction

A notification is a message you hand to Goravel and let it deliver. The notification class describes that message and names the channels it travels over; the notifiable — usually one of your models — supplies the address for each channel. `facades.Notification()` is the entry point for sending.

## Installation

Notifications are installed by default in the `goravel/goravel` application, so you can start using them right away. `goravel/goravel-lite` does not include them; install the facade with the `package:install` command:

```shell
go run . artisan package:install Notification
```

### Database Table

Before using the `database` channel, you need a `notifications` table to store the notifications. Generate its migration with the `notifications:table` command:

```shell
go run . artisan notifications:table
```

This creates a `<timestamp>_create_notifications_table.go` migration in `database/migrations` and auto-registers it in `bootstrap/migrations.go`. Then run the migration:

```shell
go run . artisan migrate
```

## Generating Notifications

By default, all notifications are stored in the `app/notifications` directory. If that directory doesn't exist, it will be created when you run the `make:notification` Artisan command:

```shell
go run . artisan make:notification OrderShipped
go run . artisan make:notification user/OrderShipped
```

The command scaffolds a mail-channel notification with a `Via` method and a `ToMail` method:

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

To scaffold a database-channel notification instead, pass the `--database` flag:

```shell
go run . artisan make:notification OrderProcessed --database
```

## Notification Structure

A notification is a struct that carries the data needed to build the message. The only required method is `Via`, which returns the list of channels the notification should be delivered through:

```go
package notifications

import (
  "github.com/goravel/framework/contracts/notification"
)

func (r *OrderShipped) Via(notifiable notification.Notifiable) []string {
  return []string{notification.ChannelMail, notification.ChannelDatabase}
}
```

Depending on the channels returned, the notification must implement the corresponding payload methods:

| Channel    | Contract                                                         | Method                                                                | What The Recipient Sees                        |
| ---------- | ---------------------------------------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------- |
| `mail`     | `MailableNotification`                                           | `ToMail(notifiable notification.Notifiable) notification.MailMessage` | A message in their mailbox                     |
| `database` | `DatabaseNotification`                                           | `ToDatabase(notifiable notification.Notifiable) map[string]any`       | A row in the inbox list your app reads         |
| `slack`    | `contracts.Notification` in `github.com/goravel/slack/contracts` | `ToSlack(notifiable notification.Notifiable) contracts.Message`       | A message in a Slack channel or direct message |
| custom     | —                                                                | Defined by your [custom channel](#custom-channels) implementation     | Whatever that channel sends                    |

The `slack` channel comes from the [Slack package](https://github.com/goravel/slack). Its contracts live in `github.com/goravel/slack/contracts`.

## Sending Notifications

### Using The Notifiable Contract

Every notification is addressed to a *notifiable* — typically one of your models. To make a model notifiable, implement the `Notifiable` contract. For the built-in channels, implement the typed routing contracts — `MailRoutable` with `RouteNotificationForMail` and `DatabaseRoutable` with `RouteNotificationForDatabase` — which take precedence over the generic `RouteNotificationFor` method. `RouteNotificationFor` remains the fallback and is still how custom channels resolve their addresses:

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

The address type is channel-specific:

| Channel    | Accepted types                                                                                   |
| ---------- | ------------------------------------------------------------------------------------------------ |
| `mail`     | `string` (single address), `[]string` (multiple addresses), `map[string]string` (address → name) |
| `database` | `string` (model primary key; numeric IDs are auto-converted)                                     |
| `slack`    | `string` (channel name such as `#general`, or user ID for a DM)                                  |
| custom     | Any type your [custom channel](#custom-channels) understands                                     |

`RouteNotificationForMail` returns the `map[string]string` address → name mapping directly, and `RouteNotificationForDatabase` returns the primary key as a `string`, so the typed routes never leave the address shape to chance.

Then send the notification with `facades.Notification().Send()`:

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

### Using The Route Method

When the recipient isn't one of your models — a bare email address or an ID is all you have — skip the notifiable and pass the delivery address inline with `Route`. It returns an on-demand notifiable you can chain additional routes onto, then send with `Notify`:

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

### Send vs. SendNow

`Send` delivers through the channels returned by `Via`. If the notification implements `ShouldQueue`, the delivery is dispatched as a queued job instead of running inline; otherwise it runs synchronously in the current request. `SendNow` always delivers synchronously, bypassing the queue even for `ShouldQueue` notifications:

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

### Sending A Notification Through The Queue

A notification that implements `ShouldQueue` is delivered by a worker, not by the request that sent it. Add `OnQueue` and `OnConnection` to choose where it lands; returning `""` from either keeps the default queue and connection:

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

A queued notification that declares no retry policy (no `Tries`, or `Tries` returning `0`) is no longer single-shot: it falls back to the queue worker's `Tries` config (`facades.Queue().Worker(queue.Args{Tries: ...})`), so the worker determines how many attempts are made. A declared `Backoff` is honored on every retry — including worker-driven ones — with the last value repeating. A notification-declared `Tries` still overrides the worker's.

## Mail Notifications

When a notification's `Via` returns `mail`, implement `MailableNotification` and provide a `ToMail` method that builds the outgoing email as a `notification.MailMessage`. Use the fluent `mail.NewMessage()` builder from the `github.com/goravel/framework/notification/mail` package:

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

The builder supports the following methods:

| Method                         | Description                                             |
| ------------------------------ | ------------------------------------------------------- |
| `Subject(subject string)`      | The email subject; defaults to the notification type name |
| `To(addresses ...string)`      | Override the recipient(s); when unset, recipients resolve from `MailRoutable.RouteNotificationForMail` (falling back to `RouteNotificationFor`), preserving the address → name mapping |
| `From(address string)`         | Override the sender; empty uses the global `mail.from` config |
| `ReplyTo(address string)`      | Sets the `Reply-To` header                              |
| `Html(html string)`            | Sets the HTML body                                      |
| `Text(text string)`            | Sets the plain-text body                                |
| `HtmlView(view string, with map[string]any)` | Renders the HTML body from a [template](mail.md#using-template) |
| `TextView(view string, with map[string]any)`  | Renders the plain-text body from a [template](mail.md#using-template) |
| `Attach(paths ...string)`      | Attaches files by absolute path                         |
| `Header(key, value string)`    | Adds an arbitrary email header                          |
| `Build()`                      | Returns the finished `MailMessage`                      |

### Routing Mail Notifications

Prefer implementing the `MailRoutable` contract on the notifiable. Its `RouteNotificationForMail` returns a `map[string]string` of address → name pairs and takes precedence over `RouteNotificationFor`:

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

An empty result from `RouteNotificationForMail` is not an error by itself: the mail channel falls back to `RouteNotificationFor(notification.ChannelMail)`, which accepts a single `string` address, multiple `[]string` addresses, or a `map[string]string` of address → name pairs:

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

If both return empty, sending fails with a `NotificationMailEmptyRoute` error.

## Database Notifications

For the `database` channel, implement `DatabaseNotification` and return the data to persist from `ToDatabase`. Goravel JSON-encodes the returned map and stores it in the `data` column of the `notifications` table:

```go
func (r *OrderProcessed) ToDatabase(notifiable notification.Notifiable) map[string]any {
  return map[string]any{
    "order_id": r.OrderID,
  }
}
```

The `notifications` table has the following columns:

| Column            | Type        | Description                                         |
| ----------------- | ----------- | --------------------------------------------------- |
| `id`              | `string(36)`| Primary key; a UUID by default, or `ID()` when implemented |
| `type`            | `string`    | The notification's type name                        |
| `notifiable_type` | `string`    | The notifiable's type name                          |
| `notifiable_id`   | `string`    | The delivery address returned by `RouteNotificationForDatabase` (falling back to `RouteNotificationFor`) |
| `data`            | `text`      | The JSON-encoded data returned by `ToDatabase`      |
| `read_at`         | `timestamp` | Nullable; marks the notification as read            |
| `created_at` / `updated_at` | `timestamp` | Timestamps                                  |

### Routing Database Notifications

Prefer implementing the `DatabaseRoutable` contract on the notifiable. Its `RouteNotificationForDatabase` takes precedence over `RouteNotificationFor` and returns the notifiable's primary key as a `string`:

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

An empty result from `RouteNotificationForDatabase` is not an error by itself: the database channel falls back to `RouteNotificationFor(notification.ChannelDatabase)`, which accepts the primary key as a `string` (numeric IDs are auto-converted):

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

If both return empty, sending fails with a `NotificationDatabaseEmptyRoute` error.

### Retrieving Notifications

Query the `notifications` table directly with the [Query Builder](../database/queries.md) to retrieve a user's notifications:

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

### Read State And Unread Counts

The `read_at` column holds the read state, and no notification method writes it for you. Set it on the row through the model:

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

The unread count for a badge comes from `WhereNull` and `Count` on the same table:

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

## Custom Channels

For Slack, use the [Slack package](https://github.com/goravel/slack). It provides the `slack` channel, the `ToSlack` contract and `RouteNotificationForSlack` routing through the Slack Web API.

When the built-in `mail` and `database` channels don't fit your use case — SMS, push, etc. — implement the `Channel` contract yourself and register it with `Extend`:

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

Register the channel on the manager, usually in a [service provider](../architecture-concepts/service-providers.md) `Register` method or at bootstrap:

```go
facades.Notification().Extend(&channels.SmsChannel{})
```

Then return the channel name from a notification's `Via` method:

```go
func (r *OrderShipped) Via(notifiable notification.Notifiable) []string {
  return []string{"sms"}
}
```

### Queueable Custom Channels

To make a custom channel work with [queued notifications](#sending-a-notification-through-the-queue), implement the `ResolvableChannel` contract. It splits delivery into `Resolve` — which captures the recipient route and the channel's message payload as plain JSON data while the live values are still in scope — and `Deliver`, which sends using only that plain data. This keeps the queued dispatch job fully serializable across persisting queue drivers like `database` and `redis`:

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

Sending to an unregistered channel name returns a `NotificationChannelNotFound` error, and queuing a channel that doesn't implement `ResolvableChannel` returns a `NotificationChannelNotQueueable` error.

## Optional Contracts

Any of these contracts can sit on a notification class next to `Via`. Each one changes a single detail of delivery, and a notification without it keeps the behavior described above.

| Contract                    | Method                                                      | Purpose                                                                             |
| --------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `NotificationWithID`        | `ID() string`                                               | A custom ID for the notification (used by the database channel); defaults to a UUID |
| `NotificationWithShouldSend`| `ShouldSend(notifiable notification.Notifiable, channel string) bool` | Skip delivery for a given channel when returning `false`            |
| `NotificationWithAfterSending` | `AfterSending(notifiable notification.Notifiable, channel string) error` | Run a hook after a successful channel delivery                      |
| `NotificationWithDatabaseConnection` | `DatabaseConnection() string`                               | The database connection the notification row should be stored on; `""` for the default |
| `ShouldQueue`               | `OnQueue() string`, `OnConnection() string`                 | Queue the notification instead of sending it synchronously                            |
| `NotificationWithTries`     | `Tries(channel string) int`                                 | The maximum number of attempts for the given channel; `0` (or not implementing) means no retry policy is declared and the queue worker's `Tries` config applies |
| `NotificationWithBackoff`   | `Backoff(channel string) []time.Duration`                   | The delay before each retry attempt on channel, in order; the last value repeats. Applies to every retry, whether capped by the notification's own `Tries` or the queue worker's `Tries` |

`ShouldQueue`, `NotificationWithTries` and `NotificationWithBackoff` only change queued delivery; [Sending A Notification Through The Queue](#sending-a-notification-through-the-queue) shows where they take effect.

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

## Testing

Use the Notification fake to record notifications instead of sending them:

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

`AssertSentTo`, `AssertNotSentTo`, `AssertSentOnDemand`, `AssertSentTimes`, `AssertCount` and `AssertNothingSent` cover the usual cases. Each recorded `Sent` reports its channels, notifiable, notification and whether it would have been queued. A notifiable matches by type and, when it implements `DatabaseRoutable`, by its route.

A fake records each notification instead of sending it, and `t.Cleanup(fake.Reset)` restores the real sender when the test ends.
