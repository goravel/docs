# 广播

[[toc]]

## 简介

广播是应用通过浏览器已保持打开的 WebSocket 发出的一条消息。页面并不请求它，数据在服务器发送时到达。

客户端与服务器在同一个频道名上会合。浏览器订阅某个频道，服务器把事件调度到同一个名字，广播服务器负责把两者连起来。Goravel 承担服务器这一半：事件类、订阅规则和调度调用。

调度默认是一个排队任务。除非事件重写 `BroadcastNow()`，`facades.Broadcast().Dispatch()` 会把消息放入队列，所以在浏览器收到任何内容之前必须有工作器在运行。

## 安装

广播在 goravel/goravel 应用中默认已安装，可以直接使用。如果你的项目没有安装，可运行：

```shell
go run . artisan package:install Broadcast
```

这会创建 `config/broadcasting.go` 并在 `bootstrap/providers.go` 中注册 `broadcasting.ServiceProvider`。

### 支持的驱动

| 驱动     | 描述                                                                                                                            |
| -------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `pusher` | 广播到任何兼容 [Pusher](https://pusher.com/channels) 协议的服务器，例如 [Soketi](https://docs.soketi.app/)                       |
| `log`    | 把广播写入日志，适合本地开发                                                                                                    |
| `null`   | 丢弃所有广播，适合测试                                                                                                          |

::: tip
设置 `BROADCAST_CONNECTION=log` 后，每次广播都会写入日志。你可以在没有 Pusher 服务器的情况下，从控制器一路跟到工作器。
:::

## 跟随一次订单更新到浏览器

一笔已发货的订单展示了各部分如何配合。先读一遍这五步，再按顺序搭建。

1. 浏览器用 Echo 订阅私有频道 `orders.1`。Echo 会先向 `/broadcasting/auth` 询问当前用户是否可以监听。
2. 在 `routes/channels.go` 中用 `facades.Broadcast().Channel("orders.{orderId}", ...)` 注册的回调负责回答这个请求。它接收用户 ID 和从频道名中取出的 `orderId`，并返回是否允许订阅。
3. 订单控制器调用 `facades.Broadcast().Dispatch(context.Background(), &events.OrderShipped{OrderID: 1})`。
4. `Dispatch` 读取事件上的四个 `ShouldBroadcast` 方法。`BroadcastWhen` 决定是否发送，`BroadcastOn` 指定频道，`BroadcastAs` 指定消息名，`BroadcastWith` 构建数据。
5. 队列任务在工作器上运行，把数据交给驱动。广播服务器再转发给已订阅的浏览器，Echo 的 `listen` 回调收到它。

涉及四个文件：

- `app/events/order_shipped.go` — 事件及其 `ShouldBroadcast` 方法。
- `app/http/controllers/order_controller.go` — 调度调用。
- `routes/channels.go` — 授权回调。
- `resources/js/app.js` — Echo 订阅。

## 定义广播事件

使用 `make:event` Artisan 命令并加上 `--broadcast` 标志，生成实现 `ShouldBroadcast` 接口的事件：

```shell
go run . artisan make:event OrderShipped --broadcast
go run . artisan make:event OrderShipped --broadcast --now
```

- `--broadcast` 生成带有 `BroadcastOn`、`BroadcastAs`、`BroadcastWith` 和 `BroadcastWhen` 方法的事件，并包含 `var _ broadcasting.ShouldBroadcast = (*OrderShipped)(nil)` 编译期断言。
- 再加上 `--now` 还会生成返回 `true` 的 `BroadcastNow() bool` 方法，使事件同步广播而不是通过队列。

广播事件实现 `contracts/broadcasting` 中的 `ShouldBroadcast` 接口。它需要四个方法：

- `BroadcastOn() []string` — 要广播到的频道名称。
- `BroadcastAs() string` — 事件名称。
- `BroadcastWith() map[string]any` — 事件数据。
- `BroadcastWhen() bool` — 是否应该广播。

```go
package events

import (
  "strconv"

  "github.com/goravel/framework/broadcasting"
  contractsbroadcasting "github.com/goravel/framework/contracts/broadcasting"
)

var _ contractsbroadcasting.ShouldBroadcast = (*OrderShipped)(nil)

type OrderShipped struct {
  OrderID int
}

func (e *OrderShipped) BroadcastOn() []string {
  return []string{
    broadcasting.PrivateChannel("orders." + strconv.Itoa(e.OrderID)),
  }
}

func (e *OrderShipped) BroadcastAs() string {
  return "order.shipped"
}

func (e *OrderShipped) BroadcastWith() map[string]any {
  return map[string]any{"order": map[string]any{"id": e.OrderID}}
}

func (e *OrderShipped) BroadcastWhen() bool {
  return true
}
```

`BroadcastOn` 返回要广播到的频道名称，使用 `PublicChannel`、`PrivateChannel` 和 `PresenceChannel` 辅助函数构建。每个辅助函数返回普通的 `string` 频道名：

| 辅助函数          | 返回（`string`）    | 描述                               |
| ----------------- | ------------------- | ---------------------------------- |
| `PublicChannel`   | `orders`            | 任何人都可以订阅                   |
| `PrivateChannel`  | `private-orders`    | 需要认证和授权                     |
| `PresenceChannel` | `presence-orders`   | 类似私有频道，还会暴露订阅者身份   |

广播事件通过 `facades.Broadcast()` 而不是 `facades.Event()` 发出，因此不需要 `WithEventListeners` 条目。那个注册是给[应用事件](event.md#注册事件和监听器)用的。

### 可选接口

实现以下可选接口可以自定义事件的广播方式：

| 接口                                 | 方法                                | 用途                                                                                                                 |
| ------------------------------------ | ----------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `ShouldBroadcastNow`                 | `BroadcastNow() bool`               | 同步广播而不是通过队列                                                                                               |
| `ShouldBroadcastWithQueue`           | `BroadcastQueue() string`           | 使用的队列名称                                                                                                       |
| `ShouldBroadcastWithQueueConnection` | `BroadcastQueueConnection() string` | 使用的队列连接                                                                                                       |
| `ShouldBroadcastWithConnections`     | `BroadcastConnections() []string`   | 使用的广播连接                                                                                                       |
| `ShouldBroadcastWithDelay`           | `BroadcastDelay() time.Time`        | 延迟广播到指定时间                                                                                                   |
| `ShouldBroadcastWithTimeout`         | `BroadcastTimeout() time.Duration`  | 限制广播最长耗时                                                                                                     |
| `ShouldBroadcastWithTries`           | `BroadcastTries() int`              | 排队广播的最大尝试次数；`0`（或未实现该接口）表示未声明重试策略，使用队列工作器的 `Tries` 配置                     |
| `ShouldBroadcastWithBackoff`         | `BroadcastBackoff() []time.Duration` | 每次重试前的延迟，按顺序使用，最后一个值重复。适用于每次重试，无论上限来自事件自己的 `BroadcastTries` 还是队列工作器的 `Tries` |

```go
func (e *OrderShipped) BroadcastNow() bool {
  return true
}

func (e *OrderShipped) BroadcastQueue() string {
  return "broadcasts"
}

// Retry the queued broadcast up to 3 attempts, waiting 10s then 30s
// between attempts (the last backoff value repeats for later attempts).
func (e *OrderShipped) BroadcastTries() int {
  return 3
}

func (e *OrderShipped) BroadcastBackoff() []time.Duration {
  return []time.Duration{10 * time.Second, 30 * time.Second}
}
```

默认情况下，广播作为[排队任务](queues.md)调度，因此请确保有队列工作器在运行。实现 `ShouldBroadcastNow` 会跳过队列。

## 授权频道

私有频道和存在频道需要授权。Goravel 会自动注册 `/broadcasting/auth` 路由（在 `config/broadcasting.go` 的 `auth` 部分配置）来处理授权请求。

在 `routes/channels.go` 中使用 `facades.Broadcast().Channel()` 注册授权回调。回调接收已认证用户 ID 和频道名中的 `{param}` 通配符，并返回 `(authorized, userInfo)`：

```go
package routes

import (
  "context"

  "goravel/app/facades"
)

func Channels() {
  facades.Broadcast().Channel("orders.{orderId}", func(ctx context.Context, userID any, channelName string, params map[string]string) (bool, any) {
    return userID != nil && params["orderId"] != "", nil
  })
}
```

第二个返回值是广播给其他订阅者的用户信息，存在频道会使用它。

在应用启动时调用 `Channels()`：

```go
func Boot() contractsfoundation.Application {
  return foundation.Setup().
    WithRouting(func() {
      // ...
      routes.Channels()
    }).
    // ...
}
```

### 频道类

频道较多时，可以使用 `make:channel` 命令把授权提取到类中：

```shell
go run . artisan make:channel OrderChannel
```

这会在 `app/broadcasting` 中生成 `ChannelAuthFunc`：

```go
package broadcasting

import (
  "context"

  "github.com/goravel/framework/contracts/broadcasting"
)

func OrderChannel(ctx context.Context, userID any, channelName string, params map[string]string) (bool, any) {
  return false, nil
}

var _ broadcasting.ChannelAuthFunc = OrderChannel
```

在 `routes/channels.go` 中注册它：

```go
facades.Broadcast().Channel("orders.{orderId}", appbroadcasting.OrderChannel)
```

## 调度事件

使用 `facades.Broadcast().Dispatch()` 调度事件。实现 `ShouldBroadcast` 的事件会被广播：

```go
package controllers

import (
  "context"

  "github.com/goravel/framework/contracts/http"

  "goravel/app/events"
  "goravel/app/facades"
)

func (c *OrderController) Ship(ctx http.Context) http.Response {
  err := facades.Broadcast().Dispatch(context.Background(), &events.OrderShipped{
    OrderID: 1,
  })
  if err != nil {
    return ctx.Response().String(http.StatusInternalServerError, err.Error())
  }

  return ctx.Response().Success().Json(http.Json{"message": "shipped"})
}
```

## 接收广播

由于 Goravel 的广播驱动使用 [Pusher 协议](https://pusher.com/docs/channels/library_auth_reference/pusher-websockets-protocol/)，你可以用 [Laravel Echo](#laravel-echo) 或原始 WebSocket 客户端接收广播。Echo 是常用选择，它替你完成订阅握手；原始客户端留给无法使用 Echo 的前端。

### Laravel Echo

安装 [Laravel Echo](https://github.com/laravel/echo)，它封装了 Pusher 协议，可用于任何兼容 Pusher 的服务器：

```shell
npm install laravel-echo pusher-js
```

```js
import Echo from 'laravel-echo'
import Pusher from 'pusher-js'

window.Pusher = Pusher

window.Echo = new Echo({
  broadcaster: 'pusher',
  key: import.meta.env.VITE_PUSHER_APP_KEY,
  wsHost: import.meta.env.VITE_PUSHER_HOST,
  wsPort: import.meta.env.VITE_PUSHER_PORT,
  forceTLS: false
})
```

订阅私有频道并监听事件：

```js
Echo.private(`orders.${orderId}`).listen('.order.shipped', (e) => {
  console.log(e.order)
})
```

注意 `.order.shipped` 前面的点：它告诉 Echo 直接使用 `BroadcastAs` 中的名称，而不是添加命名空间前缀。

离开频道使用 `leave`：

```js
Echo.leave(`orders.${orderId}`)
```

### 原始 WebSocket

如果不想使用 Echo，可以直接使用任何 Pusher 协议的 WebSocket 客户端。以下示例使用浏览器原生 `WebSocket` API。

#### 连接

连接到 `/app/{key}`。连接 URL 使用 Pusher `key` 和广播配置中的 WebSocket 主机：

```js
const ws = new WebSocket(
  'ws://127.0.0.1:6001/app/test-key?protocol=7&client=js&version=7.0.0'
)

let socketId = ''

ws.onmessage = (evt) => {
  const msg = JSON.parse(evt.data)

  // Save the socket ID from the connection handshake, it is required for
  // authorizing private and presence channels.
  if (msg.event === 'pusher:connection_established') {
    socketId = JSON.parse(msg.data).socket_id
  }

  // Handle your application's broadcast events.
  if (msg.event === 'order.shipped') {
    console.log(JSON.parse(msg.data))
  }
}
```

#### 订阅公共频道

发送带有频道名称的 `pusher:subscribe` 消息。公共频道不需要授权：

```js
ws.send(
  JSON.stringify({
    event: 'pusher:subscribe',
    data: { channel: 'orders.1' }
  })
)
```

#### 订阅私有频道

私有频道和存在频道需要授权。首先从 `/broadcasting/auth` 端点获取令牌，提交 `socket_id` 和 `channel_name`。请求必须以当前用户身份认证：

```js
const resp = await fetch('/broadcasting/auth', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded',
    Authorization: jwtToken
  },
  body: `socket_id=${encodeURIComponent(socketId)}&channel_name=${encodeURIComponent(channelName)}`
})

const { auth, channel_data } = await resp.json()
```

然后使用返回的令牌（存在频道还需 `channel_data`）订阅：

```js
ws.send(
  JSON.stringify({
    event: 'pusher:subscribe',
    data: {
      channel: channelName,
      auth,
      ...(channel_data ? { channel_data } : {})
    }
  })
)
```

## 存在频道

存在频道是私有频道，还会暴露当前订阅者，因此可以轻松构建“谁在查看此页面”等协作功能。

授权存在频道并返回要广播给其他订阅者的用户信息：

```go
func Channels() {
  facades.Broadcast().Channel("team.{teamId}", func(ctx context.Context, userID any, channelName string, params map[string]string) (bool, any) {
    if userID == nil || params["teamId"] == "" {
      return false, nil
    }

    return true, map[string]any{"id": userID, "name": "Alice"}
  })
}
```

从 `BroadcastOn` 返回 `PresenceChannel` 即可广播到存在频道：

```go
func (e *TeamCreated) BroadcastOn() []string {
  return []string{
    broadcasting.PresenceChannel("team." + strconv.Itoa(e.TeamID)),
  }
}
```

使用 Echo 的 `join` 方法加入存在频道：

```js
Echo.join(`team.${teamId}`)
  .here((users) => {
    console.log(users)
  })
  .joining((user) => {
    console.log(user.name)
  })
  .leaving((user) => {
    console.log(user.name)
  })
```

使用原始 WebSocket 客户端时，成员变化通过 `pusher_internal:member_added` 和 `pusher_internal:member_removed` 事件报告，初始成员列表在 `pusher_internal:subscription_succeeded` 消息中：

```js
ws.onmessage = (evt) => {
  const msg = JSON.parse(evt.data)
  const data = typeof msg.data === 'string' ? JSON.parse(msg.data) : msg.data

  if (msg.event === 'pusher_internal:subscription_succeeded') {
    console.log('Members:', data.presence.ids)
  }
  if (msg.event === 'pusher_internal:member_added') {
    console.log('Joined:', data.user_info)
  }
  if (msg.event === 'pusher_internal:member_removed') {
    console.log('Left:', data.user_id)
  }
}
```
