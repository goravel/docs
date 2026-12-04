# Fakes

[[toc]]

## Introduction

A fake records what an outbound call would do instead of doing it: a sent mail, a pushed job, a dispatched event, a sent notification or a stored file. Your test can then assert on the record without touching a mail server, a queue, a broadcast channel or the real disk.

Each facade returns a fake object from its `Fake()` method. The fake stays active until `Reset()` restores the real behaviour and clears the records. Register the reset with `t.Cleanup` so it also runs when an assertion fails.

Each module page documents its own fake:

- [Mail](../digging-deeper/mail.md#testing)
- [Queue](../digging-deeper/queues.md#testing)
- [Event](../digging-deeper/event.md#testing)
- [Notification](../digging-deeper/notifications.md#testing)
- [Storage](../digging-deeper/filesystem.md#testing)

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
