# Events

## Introduction

Goravel's events provide a simple observer pattern implementation, allowing you to subscribe and listen to various events that occur within your application. Event classes are typically stored in the `app/events` directory, while their listeners are stored in `app/listeners`. Don't worry if you don't see these directories in your application as they will be created for you as you generate events and listeners using Artisan console commands.

Events serve as a great way to decouple various aspects of your application, as a single event can have multiple listeners that do not depend on each other. For example, you may wish to send a Slack notification to your user each time an order is shipped. Instead of coupling your order processing code to your Slack notification code, you can raise an `app/events/OrderShipped` event which a listener can receive and use to dispatch a Slack notification.

## Generating Events & Listeners

You can use the `make:event` and `make:listener` Artisan commands to generate individual events and listeners:

```shell
go run . artisan make:event PodcastProcessed
go run . artisan make:event user/PodcastProcessed

go run . artisan make:listener SendPodcastNotification
go run . artisan make:listener user/SendPodcastNotification
```

## Register Events & Listeners

Register application listeners in `bootstrap/app.go` with `WithEventListeners`. Each call returns one `event.Entry`:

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

- `event.On` binds `event.Listener` pointers to an event value.
- `event.Func` binds closures to an event value.
- `event.OnName` binds listeners to a name or wildcard pattern, such as `user.*`.
- `event.FuncName` binds closures to a name or wildcard pattern.

A listener of `On` or `Func` receives the event value. A listener of `OnName` or `FuncName` receives the event name.
The event value in `event.On` only names the event. The listener receives the value the dispatch carries, not this instance.

The callback runs once at build time, after every service provider has booted, so it may use facades.

To register a listener at runtime, pass the same `event.Entry` to `facades.Event().Listen()`. It returns an error when the entry can never fire:

```go
err := facades.Event().Listen(event.On(&events.OrderShipped{}, &listeners.SendShipmentNotification{}))
```

## Defining Events

An event class is a data container that holds the information related to the event:

```go
// app/events/order_shipped.go
package events

type OrderShipped struct {
  OrderID int
}
```

`On` and `Func` take a value that implements `event.Event`. Its `Handle` method receives and returns `[]event.Arg`, and the processed arguments reach every listener of the dispatch. A name entry needs no event type at all:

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

An event value is named by the package path plus the type name, for example `github.com/acme/app/events.OrderShipped`. Two packages named `events` do not collide. A name entry uses the string passed to `event.OnName` or `event.FuncName`.

## Defining Listeners

A listener receives the event value, or its name when the entry names no value:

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
    // A name entry and DispatchName carry no value.
    return nil
  }

  facades.Log().Infof("order %d shipped", shipped.OrderID)

  return nil
}
```

`event` is the value the dispatch carried. `OnName`, `FuncName` and `DispatchName` name no value, so `event` is the canonical name string. Check the type before you read a field.

One listener's error does not stop the others. `Dispatch` runs every registered listener, collects each error in the returned `event.Result`, and hands the caller the whole set: `result.Error()` joins them into one error, and `result.Errors()` lists them one by one.

## Queued Event Listeners

Queueing listeners can be beneficial if your listener is going to perform a slow task such as sending an email or making an HTTP request. Before using queued listeners, make sure to [configure your queue](queues.md) and start a queue worker on your server or local development environment.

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

The queue payload leads with the event name and a JSON copy of the event. The worker rebuilds the copy as the type the entry named, so exported fields arrive as dispatched.

::: warning Only JSON fields cross the queue
A queued listener gets a JSON copy of the event, so an unexported field arrives zero. An event that JSON cannot encode fails the dispatch with an error.
:::

### Queued Event Listeners & Database Transactions

When queued listeners are dispatched within database transactions, the queue may process them before the database transaction has been committed. When this happens, any updates you have made to models or database records during the database transaction may not yet be reflected in the database. In addition, any models or database records created within the transaction may not exist in the database. If your listener depends on these models, unexpected errors can occur when the job that dispatches the queued listener is processed. At this time, the event needs to be placed outside the database transactions.

## Dispatching Events

A dispatch closes the loop: the event class holds the data, `WithEventListeners` registers a listener for it, and `Dispatch` runs every listener registered under the event name. The returned `event.Result` reports what happened, and `result.Failed()` tells you whether any listener returned an error.

Dispatch an event with `facades.Event().Dispatch()`, passing the event value and an optional payload slice:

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
    // result.Error() joins every listener error.
    facades.Log().Error(result.Error())
  }
}
```

The payload is one `[]event.Arg` slice, the same shape `queue.Job` takes. `DispatchName("user.created", args)` fires a name with no value, and its listeners receive the name.

`Dispatch` calls the event's own `Handle` method before the listeners run. `DispatchName` has no event, so no `Handle` runs.

`event.Result` exposes `Failed()`, `Error()` and `Errors()`. `Error()` joins the errors of every failed listener; `Errors()` returns them one by one.

## Wildcard Listeners

A pattern such as `user.*` matches every event name that starts with `user.`. A wildcard entry is a name entry, so its listener receives the matched event name, never the event value:

```go
// app/providers/event_service_provider.go
facades.Event().Listen(event.FuncName("user.*", func(event any, args ...any) error {
  facades.Log().Info(event.(string))

  return nil
}))
```

Overlapping patterns run in registration order. Exact listeners run before wildcard listeners.

## Testing

Use the Event fake to record dispatches instead of calling the listeners:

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

`Fake` takes an event value, or a name or wildcard pattern such as `"user.*"`. `AssertDispatched` runs its function against every matching record. `Dispatched(&events.OrderShipped{})` returns the records, and each record exposes `Event()`, `Name()`, `Args()`, `Arg()` and `HasArg()`. `Event()` is the dispatched value, nil for a `DispatchName` call. `AssertListening` checks that a listener is registered, and `AssertListeningSignature` checks it by signature. Faked events do not reach their listeners.

A fake records each dispatch instead of calling listeners, and `t.Cleanup(fake.Reset)` restores the real dispatcher when the test ends.

## `event.Arg.Type` Supported Types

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
