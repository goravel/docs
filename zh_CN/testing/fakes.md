# 伪对象

[[toc]]

## 简介

伪对象记录外部调用本应产生的结果，而不是真正执行：发送邮件、推送任务、调度事件、发送通知或存储文件。测试随后可以对这些记录断言，而不需要邮件服务器、队列、广播通道或真实磁盘。

每个 facade 的 `Fake()` 方法都会返回伪对象。伪对象会一直生效，直到调用 `Reset()` 恢复真实行为并清空记录。把重置注册到 `t.Cleanup`，这样即使断言失败也会执行。

每个模块页面会介绍自己的伪对象：

- [邮件](../digging-deeper/mail.md#测试)
- [队列](../digging-deeper/queues.md#测试)
- [事件](../digging-deeper/event.md#测试)
- [通知](../digging-deeper/notifications.md#测试)
- [存储](../digging-deeper/filesystem.md#测试)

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
