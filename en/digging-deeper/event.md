# Events

[[toc]]

## Introduction

Goravel's events provide a simple observer pattern implementation, allowing you to subscribe and listen to various events that occur within your application. Event classes are typically stored in the `app/events` directory, while their listeners are stored in `app/listeners`. Don't worry if you don't see these directories in your application as they will be created for you as you generate events and listeners using Artisan console commands.

Events serve as a great way to decouple various aspects of your application, as a single event can have multiple listeners that do not depend on each other. For example, you may wish to send a Slack notification to your user each time an order is shipped. Instead of coupling your order processing code to your Slack notification code, you can raise an `app/events/OrderShipped` event which a listener can receive and use to dispatch a Slack notification.

## Register Events & Listeners

Register listeners with `facades.Event().Listen()`. It accepts an event, a listener and returns an error when the registration can never fire:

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

The first argument may be a string event name, an event value, a slice of either, or a wildcard pattern. The listeners may be `event.Listener` values, `func(any, ...any) error` closures, or typed `func(*OrderShipped) error` closures:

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

A typed closure resolves the event from its parameter type. It cannot be registered on another event or on a wildcard.

`Listen` validates every event and listener before registering anything. A nil listener, a value listener, an empty signature or an unknown event returns an error.

`WithEvents` and `facades.Event().Register()` still work but are deprecated. They can only register programmatic events and listeners, not string events, wildcards or closures.

### Generating Events & Listeners

You can use the `make:event` and `make:listener` Artisan commands to generate individual events and listeners:

```shell
./artisan make:event PodcastProcessed
./artisan make:event user/PodcastProcessed

./artisan make:listener SendPodcastNotification
./artisan make:listener user/SendPodcastNotification
```

## Defining Events

An event class is a data container that holds the information related to the event. A plain struct is enough:

```go
package events

type OrderShipped struct {
  OrderID int
}
```

An event may implement `event.Event`. Its `Handle` method receives and returns `[]event.Arg`, and the processed arguments are passed to every listener:

```go
package events

import "github.com/goravel/framework/contracts/event"

type OrderShipped struct{}

func (receiver *OrderShipped) Handle(args []event.Arg) ([]event.Arg, error) {
  return args, nil
}
```

The event name is the package path plus the type name, for example `github.com/acme/app/events.OrderShipped`. Two packages named `events` do not collide.

## Defining Listeners

A listener receives the event name and the event data. It never receives the event object itself:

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

The event name is what a wildcard listener is matched against. The event object does not cross the queue: a queued listener runs in another process, so every value it needs must travel in `args`.

### Stopping The Propagation Of An Event

`Dispatch` runs every listener and collects their errors. Returning an error from `Handle` does not stop the remaining listeners. Inspect the result to see which ones failed.

The deprecated `Job` keeps its fail-fast behaviour: it stops at the first listener error so the jobs behind it are not queued.

## Queued Event Listeners

Queueing listeners can be beneficial if your listener is going to perform a slow task such as sending an email or making an HTTP request. Before using queued listeners, make sure to [configure your queue](queues.md) and start a queue worker on your server or local development environment.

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

### Queued Event Listeners & Database Transactions

When queued listeners are dispatched within database transactions, the queue may process them before the database transaction has been committed. When this happens, any updates you have made to models or database records during the database transaction may not yet be reflected in the database. In addition, any models or database records created within the transaction may not exist in the database. If your listener depends on these models, unexpected errors can occur when the job that dispatches the queued listener is processed. At this time, the event needs to be placed outside the database transactions.

## Dispatching Events

Dispatch an event with `facades.Event().Dispatch()`, passing the optional payload:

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
    // result.Error() joins every listener error.
    facades.Log().Error(result.Error())
  }
}
```

`event.Result` exposes `Failed()`, `Error()` and `Errors()`. `Error()` joins the errors of every failed listener; `Errors()` returns them one by one.

The deprecated `facades.Event().Job(...).Dispatch()` still works and stops at the first error.

## Wildcard Listeners

A pattern such as `user.*` matches every event name that starts with `user.`. A wildcard listener receives the matched event name:

```go
facades.Event().Listen("user.*", func(evt any, args ...any) error {
  facades.Log().Info(evt.(string))

  return nil
})
```

Overlapping patterns run in registration order. Exact listeners run before wildcard listeners.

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

## Testing

Use the Event fake to record dispatches instead of calling the listeners:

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

`AssertDispatched` runs its function against every matching dispatch. `Dispatched()` returns the records, and each `Dispatched` exposes the event, its name and its arguments. `AssertListening` checks that a listener is registered for an event. Faked events do not reach their listeners.

A fake records each dispatch instead of calling listeners, and `t.Cleanup(fake.Reset)` restores the real dispatcher when the test ends.
