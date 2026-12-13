# 事件系统

## 简介

Goravel 的事件系统提供了一个简单的观察者模式的实现，允许你能够订阅和监听在你的应用中的发生的各种事件。 事件类一般来说存储在 `app/events` 目录，监听者的类存储在 `app/listeners` 目录。 不要担心在你的应用中没有看到这两个目录，因为通过 Artisan 命令行来创建事件和监听者的时候目录会同时被创建。

事件系统可以作为一个非常棒的方式来解耦你的系统的方方面面，因为一个事件可以有多个完全不相关的监听者。 例如，你希望每当有订单发出的时候都给你发送一个 Slack 通知。 你不必将处理订单的代码和发送 Slack 消息的代码放在一起，你只需要触发一个 `app/events/OrderShipped` 事件，然后事件监听者可以收到这个事件然后发送 Slack 通知。

## 生成事件和监听器

你可以使用 `make:event` 以及 `make:listener` 用于生成单个事件和监听器的 `Artisan` 命令：

```shell
go run . artisan make:event PodcastProcessed
go run . artisan make:event user/PodcastProcessed

go run . artisan make:listener SendPodcastNotification
go run . artisan make:listener user/SendPodcastNotification
```

## 注册事件和监听器

在 `bootstrap/app.go` 中使用 `WithEventListeners` 注册应用监听器。每次调用返回一个 `event.Entry`：

```go
// bootstrap/app.go
func Boot() contractsfoundation.Application {
  return foundation.Setup().
    WithEventListeners(func() []event.Entry {
      return []event.Entry{
        event.On(&events.OrderShipped{}, &listeners.SendShipmentNotification{}),
        event.OnName("user.created", &listeners.SendWelcomeMail{}),
        event.FuncName("user.*", func(event any, args ...any) error {
          return nil
        }),
      }
    }).
    WithConfig(config.Boot).
    Create()
}
```

- `event.On` 把 `event.Listener` 指针绑定到事件值。
- `event.Func` 把闭包绑定到事件值。
- `event.OnName` 把监听器绑定到名称或通配符模式，例如 `user.*`。
- `event.FuncName` 把闭包绑定到名称或通配符模式。

`On` 和 `Func` 的监听器接收事件值。`OnName` 和 `FuncName` 的监听器接收事件名。
`event.On` 中的事件值只用来确定事件名。监听器收到的是调度时传入的值，不是这个实例。

回调在构建时运行一次，此时所有服务提供者都已启动，因此可以使用 facade。

要在运行时注册监听器，把同样的条目传给 `facades.Event().Listen()`。当条目永远不会触发时，它会返回错误：

```go
err := facades.Event().Listen(event.On(&events.OrderShipped{}, &listeners.SendShipmentNotification{}))
```

## 定义事件

事件类是一个保存事件相关信息的容器：

```go
// app/events/order_shipped.go
package events

type OrderShipped struct {
  OrderID int
}
```

`On` 和 `Func` 接收实现 `event.Event` 的值。它的 `Handle` 方法接收并返回 `[]event.Arg`，处理后的参数会传给这次调度的每个监听器。名称条目不需要事件类型。

```go
// app/events/order_shipped.go
package events

import "github.com/goravel/framework/contracts/event"

type OrderShipped struct {
  OrderID int
}

func (receiver *OrderShipped) Handle(args []event.Arg) ([]event.Arg, error) {
  return args, nil
}
```

事件值的名称是包路径加类型名，例如 `github.com/acme/app/events.OrderShipped`。两个都叫 `events` 的包不会冲突。名称条目使用传给 `event.OnName` 或 `event.FuncName` 的字符串。

## 定义监听器

监听器接收事件值；当条目没有指定值时，接收事件名：

```go
// app/listeners/send_shipment_notification.go
package listeners

import (
  "github.com/goravel/framework/contracts/event"

  "goravel/app/events"
  "goravel/app/facades"
)

type SendShipmentNotification struct{}

func (receiver *SendShipmentNotification) Signature() string {
  return "send_shipment_notification"
}

func (receiver *SendShipmentNotification) Queue(args ...any) event.Queue {
  return event.Queue{
    Enable:     false,
    Connection: "",
    Queue:      "",
  }
}

func (receiver *SendShipmentNotification) Handle(event any, args ...any) error {
  shipped, ok := event.(*events.OrderShipped)
  if !ok {
    // 名称条目和 DispatchName 不携带值。
    return nil
  }

  facades.Log().Infof("order %d shipped", shipped.OrderID)

  return nil
}
```

`event` 是调度携带的值。`OnName`、`FuncName` 和 `DispatchName` 不携带值，因此 `event` 是规范事件名。读取字段前先做类型断言。

一个监听器出错不会阻止其他监听器。`Dispatch` 会运行所有已注册的监听器，把每个错误收集到返回的 `event.Result` 中，整体交给调用方：`result.Error()` 把它们合并成一个错误，`result.Errors()` 逐个列出。

## 事件监听器队列

如果侦听器执行缓慢的任务如发送电子邮件或发出 HTTP 请求，你可以将任务丢给队列处理。 在开始使用队列监听器之前，请确保在你的服务器或者本地开发环境中 [配置队列](queues.md) 并启动一个队列监听器。

```go
// app/listeners/send_shipment_notification.go
package listeners

...

func (receiver *SendShipmentNotification) Queue(args ...any) event.Queue {
  return event.Queue{
    Enable:     true,
    Connection: "",
    Queue:      "notifications",
  }
}

func (receiver *SendShipmentNotification) Handle(event any, args ...any) error {
  shipped, ok := event.(*events.OrderShipped)
  if !ok {
    return nil
  }

  return facades.Mail().To([]string{shipped.Email}).Subject("Your order shipped").Send()
}
```

队列载荷以事件名开头，后面是事件的 JSON 副本。工作器按条目指定的类型重建副本，导出字段按调度时的值到达。

::: warning 只有 JSON 字段能穿过队列
排队的监听器收到的是事件的 JSON 副本，未导出字段到达时是零值。JSON 无法编码的事件会让这次调度失败。
:::

### 排队事件监听器和数据库事务

当在数据库事务中调度排队的监听器时，它们可能会在提交数据库事务之前由队列进行处理。 发生这种情况时，你在数据库事务期间对模型或数据库记录所做的任何更新可能尚未反映在数据库中。 此外，在事务中创建的任何模型或数据库记录可能不存在于数据库中。 如果监听器依赖于这些模型，则在处理分派排队监听器的作业时，可能会发生意外错误。 这时需要将事件置于数据库事务之外。

## 调度事件

一次调度把各部分连起来：事件类保存数据，`WithEventListeners` 为它注册监听器，`Dispatch` 运行以该事件名注册的每个监听器。返回的 `event.Result` 报告执行结果，`result.Failed()` 告诉你是否有监听器返回了错误。

使用 `facades.Event().Dispatch()` 调度事件，传入事件值和可选的数据切片：

```go
// app/http/controllers/user_controller.go
package controllers

import (
  "github.com/goravel/framework/contracts/event"
  "github.com/goravel/framework/contracts/http"

  "goravel/app/events"
  "goravel/app/facades"
)

type UserController struct{}

func (r UserController) Show(ctx http.Context) {
  result := facades.Event().Dispatch(&events.OrderShipped{OrderID: 1}, []event.Arg{
    {Type: "int", Value: 1},
  })

  if result.Failed() {
    // result.Error() 会合并所有监听器的错误。
    facades.Log().Error(result.Error())
  }
}
```

数据是一个 `[]event.Arg` 切片，与 `queue.Job` 的形状相同。`DispatchName("user.created", args)` 按名称触发，不携带事件值，它的监听器接收名称。

监听器运行前，`Dispatch` 会调用事件自己的 `Handle` 方法处理数据。`DispatchName` 没有事件，因此不会运行 `Handle`。

`event.Result` 提供 `Failed()`、`Error()` 和 `Errors()`。`Error()` 合并每个失败监听器的错误；`Errors()` 逐个返回它们。

## 通配符监听器

像 `user.*` 这样的模式会匹配所有以 `user.` 开头的事件名。通配符条目是名称条目，因此它的监听器接收匹配到的事件名，永远不会收到事件值：

```go
// app/providers/event_service_provider.go
facades.Event().Listen(event.FuncName("user.*", func(event any, args ...any) error {
  facades.Log().Info(event.(string))

  return nil
}))
```

重叠的模式按注册顺序运行。精确监听器先于通配符监听器运行。

## 测试

使用事件伪对象记录调度，而不是调用监听器：

```go
func (s *ExampleTestSuite) TestOrderShippedEvent() {
  fake := facades.Event().Fake()
  s.T().Cleanup(fake.Reset)

  result := facades.Event().Dispatch(&events.OrderShipped{OrderID: 1}, []event.Arg{
    {Type: "int", Value: 1},
  })
  s.False(result.Failed())

  s.True(fake.AssertDispatched(&events.OrderShipped{}, func(d event.Dispatched) bool {
    return d.HasArg(1)
  }))
  s.True(fake.AssertDispatchedTimes(&events.OrderShipped{}, 1))
  s.True(fake.AssertNotDispatched(&events.OrderCancelled{}))
}
```

`Fake` 接收事件值，或名称、通配符模式，例如 `"user.*"`。`AssertDispatched` 会对每个匹配的记录运行其函数。`Dispatched(&events.OrderShipped{})` 返回记录，每条记录暴露 `Event()`、`Name()`、`Args()`、`Arg()` 和 `HasArg()`。`Event()` 是调度的值，`DispatchName` 调用时为 nil。`AssertListening` 检查监听器是否已注册，`AssertListeningSignature` 按签名检查。被伪装的事件不会到达监听器。

伪对象记录每次调度而不调用监听器，`t.Cleanup(fake.Reset)` 在测试结束时恢复真实调度器。

## `event.Arg.Type` 支持的类型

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
