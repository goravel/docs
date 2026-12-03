# Fakes

[[toc]]

## Introduction

A fake records what an outbound call would do instead of doing it: a sent mail, a pushed job, a dispatched event, a sent notification or a stored file. Your test can then assert on the record without touching a mail server, a queue, a broadcast channel or the real disk.

Each facade returns a fake object from its `Fake()` method. The fake stays active until `Reset()` restores the real behaviour and clears the records. Register the reset with `t.Cleanup` so it also runs when an assertion fails.

## Mail

```go
func (s *ExampleTestSuite) TestInvoicePaidSendsMail() {
  fake := facades.Mail().Fake()
  s.T().Cleanup(fake.Reset)

  s.Http(s.T()).Post("/invoices/1/pay", nil).AssertOk()

  s.True(fake.AssertSent(func(m mail.Message) bool {
    return m.HasTo("ana@example.com") && m.Subject == "Invoice paid"
  }))
  s.True(fake.AssertSentCount(1))
  s.True(fake.AssertNothingQueued())
}
```

`AssertSent` and `AssertQueued` take a function that receives the recorded `mail.Message`. Use `HasTo`, `HasCc`, `HasBcc` and `HasAttachment` to check recipients and attachments. `AssertNothingSent`, `AssertNothingQueued`, `AssertNothingOutgoing`, `AssertSentCount` and `AssertQueuedCount` cover the rest.

The fake records mail sent through the facade and through mail notifications. The message holds the rendered HTML and text, so you can assert on content after the views ran.

See [Mail](../digging-deeper/mail.md) for the full API.

## Queue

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

See [Queues](../digging-deeper/queues.md) for the full API.

## Event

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

See [Events](../digging-deeper/event.md) for the full API.

## Notification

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

See [Notifications](../digging-deeper/notifications.md) for the full API.

## Storage

```go
func (s *ExampleTestSuite) TestAvatarUpload() {
  fake := facades.Storage().Fake()
  s.T().Cleanup(func() { _ = fake.Reset() })

  s.Http(s.T()).Post("/avatar", nil).AssertOk()

  s.True(fake.AssertExists("avatars/ana.png"))
  s.True(fake.AssertMissing("avatars/old.png"))
  s.True(fake.AssertCount("avatars", 1))
}
```

`Storage().Fake()` replaces the default disk with a new empty temporary directory; pass a disk name to fake another disk. `AssertExists`, `AssertMissing`, `AssertCount` and `AssertDirectoryEmpty` inspect the files. `Reset` restores the disk and removes the temporary directory, so a test never sees files from another.

See [File Storage](../digging-deeper/filesystem.md) for the full API.

## Resetting Fakes

Every fake has `Reset()`. Call it when the test ends:

```go
fake := facades.Mail().Fake()
defer fake.Reset()
```

`defer` does not run when the process exits early. In a test, `t.Cleanup` is safer:

```go
fake := facades.Mail().Fake()
t.Cleanup(fake.Reset)
```

`Storage` is the exception: its `Reset` returns an error, so discard it explicitly:

```go
fake := facades.Storage().Fake()
t.Cleanup(func() { _ = fake.Reset() })
```

Fakes record effects for the current process. They do not replace the effect across processes, so a test that needs a real worker or a real queue connection should not fake that facade.

The fake contracts are [`mail`](https://github.com/goravel/framework/blob/master/contracts/mail/fake.go), [`event`](https://github.com/goravel/framework/blob/master/contracts/event/fake.go), [`queue`](https://github.com/goravel/framework/blob/master/contracts/queue/fake.go), [`notification`](https://github.com/goravel/framework/blob/master/contracts/notification/fake.go) and [`filesystem`](https://github.com/goravel/framework/blob/master/contracts/filesystem/storage.go).
