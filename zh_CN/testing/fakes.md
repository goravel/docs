# 伪对象

[[toc]]

## 简介

伪对象记录外部调用本应产生的结果，而不是真正执行：发送邮件、推送任务、调度事件、发送通知或存储文件。测试随后可以对这些记录断言，而不需要邮件服务器、队列、广播通道或真实磁盘。

每个 facade 的 `Fake()` 方法都会返回伪对象。伪对象会一直生效，直到调用 `Reset()` 恢复真实行为并清空记录。把重置注册到 `t.Cleanup`，这样即使断言失败也会执行。

## 邮件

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

`AssertSent` 和 `AssertQueued` 接收一个函数，参数是记录下来的 `mail.Message`。使用 `HasTo`、`HasCc`、`HasBcc` 和 `HasAttachment` 检查收件人和附件。`AssertNothingSent`、`AssertNothingQueued`、`AssertNothingOutgoing`、`AssertSentCount` 和 `AssertQueuedCount` 覆盖其余情况。

伪对象会记录通过 facade 和邮件通知发送的邮件。消息保存渲染后的 HTML 和文本，因此可以在视图执行后对内容断言。

完整 API 参见[邮件](../digging-deeper/mail.md)。

## 队列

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

完整 API 参见[队列](../digging-deeper/queues.md)。

## 事件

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

完整 API 参见[事件](../digging-deeper/event.md)。

## 通知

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

完整 API 参见[通知](../digging-deeper/notifications.md)。

## 存储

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

`Storage().Fake()` 会把默认磁盘替换为一个新的空临时目录；传入磁盘名称可以伪装其他磁盘。`AssertExists`、`AssertMissing`、`AssertCount` 和 `AssertDirectoryEmpty` 用于检查文件。`Reset` 会恢复磁盘并删除临时目录，因此测试不会看到另一个测试的文件。

完整 API 参见[文件存储](../digging-deeper/filesystem.md)。

## 重置伪对象

每个伪对象都有 `Reset()`。在测试结束时调用：

```go
fake := facades.Mail().Fake()
defer fake.Reset()
```

进程提前退出时 `defer` 不会执行。在测试中，`t.Cleanup` 更安全：

```go
fake := facades.Mail().Fake()
t.Cleanup(fake.Reset)
```

`Storage` 是例外：它的 `Reset` 返回错误，因此需要显式丢弃：

```go
fake := facades.Storage().Fake()
t.Cleanup(func() { _ = fake.Reset() })
```

伪对象只记录当前进程中的效果，不会跨进程替换真实效果。因此需要真实工作器或真实队列连接的测试不应伪装对应 facade。

伪对象接口定义位于 [`mail`](https://github.com/goravel/framework/blob/master/contracts/mail/fake.go)、[`event`](https://github.com/goravel/framework/blob/master/contracts/event/fake.go)、[`queue`](https://github.com/goravel/framework/blob/master/contracts/queue/fake.go)、[`notification`](https://github.com/goravel/framework/blob/master/contracts/notification/fake.go) 和 [`filesystem`](https://github.com/goravel/framework/blob/master/contracts/filesystem/storage.go)。
