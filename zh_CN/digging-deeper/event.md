# 事件系统

[[toc]]

## 简介

Goravel 的事件系统提供了一个简单的观察者模式的实现，允许你能够订阅和监听在你的应用中的发生的各种事件。 事件类一般来说存储在 `app/events` 目录，监听者的类存储在 `app/listeners` 目录。 不要担心在你的应用中没有看到这两个目录，因为通过 Artisan 命令行来创建事件和监听者的时候目录会同时被创建。

事件系统可以作为一个非常棒的方式来解耦你的系统的方方面面，因为一个事件可以有多个完全不相关的监听者。 例如，你希望每当有订单发出的时候都给你发送一个 Slack 通知。 你不必将处理订单的代码和发送 Slack 消息的代码放在一起，你只需要触发一个 `app/events/OrderShipped` 事件，然后事件监听者可以收到这个事件然后发送 Slack 通知。

## 注册事件和监听器

使用 `facades.Event().Listen()` 注册监听器。它接收事件与监听器，并在注册永远不会触发时返回错误：

```go
func Boot() contractsfoundation.Application {
  return foundation.Setup().
    WithCallback(func() {
      if err := facades.Event().Listen(
        &events.OrderShipped{},
        listeners.NewSendShipmentNotification(),
      ); err != nil {
        panic(err)
      }
    }).
    WithConfig(config.Boot).
    Create()
}
```

第一个参数可以是字符串事件名、事件值、它们的切片，或者通配符模式。监听器可以是 `event.Listener` 值、`func(any, ...any) error` 闭包，或者带类型的 `func(*OrderShipped) error` 闭包：

```go
facades.Event().Listen("user.created", &listeners.SendWelcomeMail{})
facades.Event().Listen("user.*", func(evt any, args ...any) error {
  return nil
})
facades.Event().Listen(func(evt *events.UserCreated) error {
  return nil
})
facades.Event().Listen([]string{"user.created", "user.updated"}, &listeners.AuditLogger{})
```

带类型的闭包从参数类型解析事件。它不能注册到其他事件或通配符上。

`Listen` 在注册前会校验每个事件和监听器。空监听器、值类型监听器、空签名或未知事件都会返回错误。

`WithEvents` 和 `facades.Event().Register()` 仍然可用，但已废弃。它们只能注册编程式事件与监听器，不能注册字符串事件、通配符或闭包。

### 生成事件和监听器

你可以使用 `make:event` 以及 `make:listener` 用于生成单个事件和监听器的 `Artisan` 命令：

```shell
./artisan make:event PodcastProcessed
./artisan make:event user/PodcastProcessed

./artisan make:listener SendPodcastNotification
./artisan make:listener user/SendPodcastNotification
```

## 定义事件

事件类是一个保存事件相关信息的容器。一个普通的 struct 就足够了：

```go
package events

type OrderShipped struct {
  OrderID int
}
```

事件可以实现 `event.Event`。它的 `Handle` 方法接收并返回 `[]event.Arg`，处理后的参数会传给每个监听器：

```go
package events

import "github.com/goravel/framework/contracts/event"

type OrderShipped struct{}

func (receiver *OrderShipped) Handle(args []event.Arg) ([]event.Arg, error) {
  return args, nil
}
```

事件名是包路径加类型名，例如 `github.com/acme/app/events.OrderShipped`。两个都叫 `events` 的包不会冲突。

## 定义监听器

监听器接收事件名和事件数据。它永远不会收到事件对象本身：

```go
package listeners

import (
  "github.com/goravel/framework/contracts/event"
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

func (receiver *SendShipmentNotification) Handle(eventName string, args ...any) error {
  return nil
}
```

事件名就是通配符监听器匹配的值。事件对象不会跨队列传递：排队的监听器在另一个进程中运行，所以它需要的每个值都必须放在 `args` 中。

### 停止事件传播

`Dispatch` 会运行所有监听器并收集它们的错误。从 `Handle` 返回错误不会停止其他监听器。可以检查返回值来了解哪些监听器失败。

已废弃的 `Job` 保留快速失败行为：它在第一个监听器出错时停止，后面的任务不会被加入队列。

## 事件监听器队列

如果侦听器执行缓慢的任务如发送电子邮件或发出 HTTP 请求，你可以将任务丢给队列处理。 在开始使用队列监听器之前，请确保在你的服务器或者本地开发环境中 [配置队列](queues.md) 并启动一个队列监听器。

```go
package listeners

...

func (receiver *SendShipmentNotification) Queue(args ...any) event.Queue {
  return event.Queue{
    Enable:     true,
    Connection: "",
    Queue:      "notifications",
  }
}

func (receiver *SendShipmentNotification) Handle(eventName string, args ...any) error {
  name := args[0]

  return nil
}
```

### 排队事件监听器和数据库事务

当在数据库事务中调度排队的监听器时，它们可能会在提交数据库事务之前由队列进行处理。 发生这种情况时，你在数据库事务期间对模型或数据库记录所做的任何更新可能尚未反映在数据库中。 此外，在事务中创建的任何模型或数据库记录可能不存在于数据库中。 如果监听器依赖于这些模型，则在处理分派排队监听器的作业时，可能会发生意外错误。 这时需要将事件置于数据库事务之外。

## 调度事件

使用 `facades.Event().Dispatch()` 调度事件，并传入可选的数据：

```go
package controllers

import (
  "github.com/goravel/framework/contracts/event"
  "github.com/goravel/framework/contracts/http"

  "goravel/app/events"
  "goravel/app/facades"
)

type UserController struct{}

func (r UserController) Show(ctx http.Context) {
  result := facades.Event().Dispatch(&events.OrderShipped{}, []event.Arg{
    {Type: "int", Value: 1},
  })

  if result.Failed() {
    // result.Error() 会合并所有监听器的错误。
    facades.Log().Error(result.Error())
  }
}
```

`event.Result` 提供 `Failed()`、`Error()` 和 `Errors()`。`Error()` 合并每个失败监听器的错误；`Errors()` 逐个返回它们。

已废弃的 `facades.Event().Job(...).Dispatch()` 仍然可用，并在第一个错误时停止。

## 通配符监听器

像 `user.*` 这样的模式会匹配所有以 `user.` 开头的事件名。通配符监听器接收匹配到的事件名：

```go
facades.Event().Listen("user.*", func(evt any, args ...any) error {
  facades.Log().Info(evt.(string))

  return nil
})
```

重叠的模式按注册顺序运行。精确监听器先于通配符监听器运行。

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

## 测试

使用事件伪对象记录调度，而不是调用监听器：

```go
func (s *ExampleTestSuite) TestOrderShippedEvent() {
  fake := facades.Event().Fake()
  s.T().Cleanup(fake.Reset)

  result := facades.Event().Dispatch(&events.OrderShipped{}, []event.Arg{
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

`AssertDispatched` 会对每个匹配的调度运行其函数。`Dispatched()` 返回记录，每个 `Dispatched` 暴露事件、名称和参数。`AssertListening` 检查监听器是否已注册到事件。被伪装的事件不会到达监听器。

伪对象记录每次调度而不调用监听器，`t.Cleanup(fake.Reset)` 在测试结束时恢复真实调度器。
