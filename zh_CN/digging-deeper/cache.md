# 缓存系统

## 简介

Goravel 提供了可拓展的缓存模块，该模块可以使用 `facades.Cache()` 进行操作。 框架默认自带 `memory` 驱动，如需其他驱动，请查看对应的独立扩展包：

| 驱动    | 链接                                                                                                   |
| ----- | ---------------------------------------------------------------------------------------------------- |
| Redis | [https://github.com/goravel/redis](https://github.com/goravel/redis) |

## 配置

在 `config/cache.go` 中进行所有自定义配置。

### 缓存键前缀

`prefix` 配置会添加到每个缓存键之前，避免多个应用共用同一缓存存储时发生键冲突。 前缀为 `goravel_cache` 时，键 `users` 会存储为 `goravel_cache:users`。 前缀为空时，键按原样存储。

```go
// config/cache.go
"prefix": config.GetString("APP_NAME", "goravel") + "_cache",
```

## 使用缓存

### 注入 Context

```go
facades.Cache().WithContext(ctx)
```

### 访问多个缓存存储

你可以通过 `Store` 方法访问各种缓存存储。 传递给 `Store` 方法的键应该对应于 `cache` 配置文件中的 `stores` 配置数组中列出的存储之一：

```go
value := facades.Cache().Store("redis").Get("foo")
```

### 从缓存中获取数据

```go
value := facades.Cache().Get("goravel", "default")
value := facades.Cache().GetBool("goravel", true)
value := facades.Cache().GetInt("goravel", 1)
value := facades.Cache().GetString("goravel", "default")
```

你可以传递一个 `func` 作为默认值。 如果指定的数据在缓存中不存在，将返回 `func` 的结果。 传递闭包的方法允许你从数据库或其他外部服务中获取默认值。 注意闭包结构 `func() any`。

```go
value := facades.Cache().Get("goravel", func() any {
    return "default"
})
```

### 在缓存中存储数据

`Put` 把一项数据按给定的时长存入缓存：

```go
err := facades.Cache().Put("goravel", "value", 5 * time.Second)
```

如果缓存的过期时间设置为 0， 则缓存将永久有效：

```go
err := facades.Cache().Put("goravel", "value", 0)
```

### 检查缓存项是否存在

`Has` 判断键在存储中是否存在，不读取它的值：

```go
bool := facades.Cache().Has("goravel")
```

### 获取和存储

有时你可能想从缓存中获取一个数据，而当请求的缓存项不存在时，程序能为你存储一个默认值。

```go
value, err := facades.Cache().Remember("goravel", 5 * time.Second, func() (any, error) {
    return "goravel", nil
})
```

如果缓存中不存在你想要的数据时，则传递给 `Remember` 方法的闭包将被执行，然后将其结果返回并放置到缓存中。

你可以使用 `RememberForever` 方法从缓存中获取数据或者永久存储它：

```go
value, err := facades.Cache().RememberForever("goravel", func() (any, error) {
    return "default", nil
})
```

### 获取并删除

`Pull` 在一次调用中返回数据并把该项从存储中删除：

```go
value := facades.Cache().Pull("goravel", "default")
```

### 只存储没有的数据

`Add` 方法将只存储缓存中不存在的数据。 如果存储成功，将返回 `true` ，否则返回 `false` 。

```go
bool := facades.Cache().Add("goravel", "value", 5 * time.Second)
```

### 数据永久存储

因为这些数据不会过期，所以必须通过 `Forget` 方法从缓存中手动删除它们。 `Forever` 方法可用于将数据持久化存储到缓存中：

```go
bool := facades.Cache().Forever("goravel", "value")
```

### 从缓存中删除数据

```go
bool := facades.Cache().Forget("goravel")
```

你可以使用 `Flush` 方法清空所有的缓存：

```go
bool := facades.Cache().Flush()
```

### 递增 / 递减值 {#递增--递减值}

`Increment` 和 `Decrement` 方法可用于调整缓存中整数项的值。 这两种方法都接受一个可选的第二个参数，指示增加或减少项目值的数量：

```go
facades.Cache().Increment("key")
facades.Cache().Increment("key", amount)
facades.Cache().Decrement("key")
facades.Cache().Decrement("key", amount)
```

## 缓存标签

仪表盘在一个请求里构建二十条报表数据，并为每条缓存十分钟。下一次导入会让这二十条同时过期，而存放在旁边的会话和设置仍然有效。标签可以一次性删除这组数据，而不动存储中的其他内容。

### 用标签分组缓存项

`Tags` 返回存储的一个视图，通过它写入或读取的每一项都会记录在这些名称下：

```go
cache := facades.Cache().Tags("reports", "daily")

err := cache.Put("summary", reports, 10*time.Minute)
value := cache.Get("summary")

// 删除任一标签下存储的所有数据。
cache.Flush()
```

数据只能通过相同顺序的相同标签访问。`Tags("reports", "daily")` 和 `Tags("daily", "reports")` 是不同的命名空间：

```go
facades.Cache().Tags("reports", "daily").Put("summary", reports, 10*time.Minute)

// nil：数据存储在其他标签顺序下。
facades.Cache().Tags("daily", "reports").Get("summary")
```

### 清空一个标签

对标签视图调用 `Flush()` 会删除其任一标签下存储的所有数据。不带名称的 `Tags()` 会得到一个 `Flush()` 不会触碰的命名空间。

标签可用于 `memory` 驱动和 Redis 驱动。其他驱动需要先实现 `Tags` 才能使用。

## 原子锁

### 管理锁

原子锁允许操作分布式锁而不用担心竞争条件。 你可以使用 `Lock` 方法创建和管理锁：

```go
lock := facades.Cache().Lock("foo", 10*time.Second)

if (lock.Get()) {
    // 锁定 10 秒...

    lock.Release()
}
```

`Get` 方法也接受一个闭包。 闭包执行后，Goravel 会自动释放锁：

```go
facades.Cache().Lock("foo").Get(func () {
    // 锁定无限期获得并自动释放...
});
```

如果在你请求时锁不可用，你可以指示 Goravel 等待指定的秒数。 如果在指定的时间限制内无法获取锁，则会返回 `false`：

```go
lock := facades.Cache().Lock("foo", 10*time.Second)
// 等待最多 5 秒后获得锁定...
if (lock.Block(5*time.Second)) {
    lock.Release()
}
```

上面的例子可以通过将闭包传递给 `Block` 方法来简化。 当一个闭包被传递给这个方法时，Goravel 将尝试在指定的秒数内获取锁，并在闭包执行后自动释放锁：

```go
facades.Cache().Lock("foo", 10*time.Second).Block(5*time.Second, func () {
    // 等待最多 5 秒后获得锁定...
})
```

如果你想释放一个锁而不考虑它的当前所有者，你可以使用 `ForceRelease` 方法：

```go
facades.Cache().Lock("processing").ForceRelease();
```

## 自定义缓存驱动

### 配置

如果你想定义一个完全自定义的驱动，可以在 `config/cache.go` 配置文件中指定 `custom` 驱动类型。
然后包含一个 `via` 选项，实现一个 `framework/contracts/cache/Driver` 接口：

```go
//config/cache.go
"stores": map[string]any{
    "memory": map[string]any{
        "driver": "memory",
    },
    "custom": map[string]any{
        "driver": "custom",
        "via":    &Logger{},
    },
},
```

### 实现驱动

实现 `contracts/cache.Driver` 接口，文件可以统一储存到 `app/extensions` 文件夹中（可修改）。该接口内嵌 `Repository`，并加入存储级操作：

```go
// framework/contracts/cache/cache.go
type Driver interface {
    Repository
    Docker() (docker.CacheDriver, error)
    Lock(key string, t ...time.Duration) Lock
    Tags(names ...string) Repository
    WithContext(ctx context.Context) Driver
}
```

`Repository` 包含 `Get`、`Put`、`Forget`、`Flush`、`Remember` 以及其他数据操作。无法支持标签的驱动可以从 `Tags` 返回自身，但它没有标签隔离：对标签视图调用 `Flush()` 会清空整个存储。完整方法列表参见[接口定义](https://github.com/goravel/framework/blob/master/contracts/cache/cache.go)。
