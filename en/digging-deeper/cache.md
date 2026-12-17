# Cache

## Introduction

Goravel provides an expandable cache module that can be operated using `facades.Cache()`. Goravel comes with a `memory` driver, for other drivers, please check the corresponding independent extension packages:

| Driver | Link                                                                 |
| ------ | -------------------------------------------------------------------- |
| Redis  | [https://github.com/goravel/redis](https://github.com/goravel/redis) |

## Configuration

Make all custom configurations in `config/cache.go`.

### Cache Key Prefix

The `prefix` option is added in front of every key, so applications sharing one cache store do not collide. With the prefix `goravel_cache`, the key `users` is stored as `goravel_cache:users`. An empty prefix stores the key as is.

```go
// config/cache.go
"prefix": config.GetString("APP_NAME", "goravel") + "_cache",
```

## Cache Usage

### Inject Context

```go
facades.Cache().WithContext(ctx)
```

### Accessing Multiple Cache Stores

You may access various cache stores via the `Store` method. The key passed to the `Store` method should correspond to one of the stores listed in the "stores" configuration array in your cache configuration file:

```go
value := facades.Cache().Store("redis").Get("foo")
```

### Retrieving Items From The Cache

```go
value := facades.Cache().Get("goravel", "default")
value := facades.Cache().GetBool("goravel", true)
value := facades.Cache().GetInt("goravel", 1)
value := facades.Cache().GetString("goravel", "default")
```

You can pass a `func` as the default value. If the specified data does not exist in the cache, the result of `func` will be returned. The transitive closure method allows you to obtain default values from the database or other external services. Note the closure structure `func() any`.

```go
value := facades.Cache().Get("goravel", func() any {
    return "default"
})
```

### Storing Items In The Cache

`Put` stores an item in the cache for a given duration:

```go
err := facades.Cache().Put("goravel", "value", 5*time.Second)
```

If the expiration time of the cache is set to `0`, the cache will be valid forever:

```go
err := facades.Cache().Put("goravel", "value", 0)
```

### Checking For Item Existence

`Has` reports whether a key exists in the store, without reading its value:

```go
bool := facades.Cache().Has("goravel")
```

### Retrieve & Store

Sometimes you may want to get data from the cache, and when the requested cache item does not exist, the program can store a default value for you.

```go
value, err := facades.Cache().Remember("goravel", 5*time.Second, func() (any, error) {
    return "goravel", nil
})
```

If the data you want does not exist in the cache, the closure passed to the `Remember` method will be executed, and then the result will be returned and placed in the cache.

You can use the `RememberForever` method to retrieve data from the cache or store it permanently:

```go
value, err := facades.Cache().RememberForever("goravel", func() (any, error) {
    return "default", nil
})
```

### Retrieve & Delete

`Pull` returns the item and removes it from the store in the same call:

```go
value := facades.Cache().Pull("goravel", "default")
```

### Store If Not Present

The `Add` method stores data only if it's not in the cache. It returns `true` if storage is successful and `false` if it's not.

```go
bool := facades.Cache().Add("goravel", "value", 5*time.Second)
```

### Storing Items Forever

The `Forever` method can be used to store data persistently in the cache. Because these data will not expire, they must be manually deleted from the cache through the `Forget` method:

```go
bool := facades.Cache().Forever("goravel", "value")
```

### Removing Items From The Cache

```go
bool := facades.Cache().Forget("goravel")
```

You can use the `Flush` method to clear all caches:

```go
bool := facades.Cache().Flush()
```

### Incrementing / Decrementing Values {#incrementing--decrementing-values}

The `Increment` and `Decrement` methods may be used to adjust the value of integer items in the cache. Both methods accept an optional second argument indicating the amount by which to increment or decrement the item's value:

```go
facades.Cache().Increment("key")
facades.Cache().Increment("key", amount)
facades.Cache().Decrement("key")
facades.Cache().Decrement("key", amount)
```

## Cache Tags

A dashboard builds twenty report items in one request and caches each of them for ten minutes. The next import makes all twenty stale, while the sessions and settings stored beside them stay valid. Tags let those twenty items be removed as one group and leave the rest of the store alone.

### Grouping Items Under Tags

`Tags` returns a view of the store, and every item written or read through that view is recorded under those names:

```go
cache := facades.Cache().Tags("reports", "daily")

err := cache.Put("summary", reports, 10*time.Minute)
value := cache.Get("summary")

// Removes every item stored under any of the tags.
cache.Flush()
```

An item is reachable only through the same tags in the same order. `Tags("reports", "daily")` and `Tags("daily", "reports")` are different namespaces:

```go
facades.Cache().Tags("reports", "daily").Put("summary", reports, 10*time.Minute)

// nil: stored under another tag order.
facades.Cache().Tags("daily", "reports").Get("summary")
```

### Clearing A Tag

`Flush()` on a tagged view removes every item stored under any one of its tags. `Tags()` with no names gives a namespace that `Flush()` does not touch.

Tags work on the `memory` driver and the Redis driver. Other drivers must implement `Tags` before they can be used with it.

## Atomic Locks

### Managing Locks

Atomic locks allow for the manipulation of distributed locks without worrying about race conditions. You may create and manage locks using the `Lock` method:

```go
lock := facades.Cache().Lock("foo", 10*time.Second)

if (lock.Get()) {
    // Lock acquired for 10 seconds...

    lock.Release()
}
```

The `Get` method also accepts a closure. After the closure is executed, Goravel will automatically release the lock:

```go
facades.Cache().Lock("foo").Get(func () {
    // Lock acquired for 10 seconds and automatically released...
});
```

If the lock is not available at the moment you request it, you may instruct Goravel to wait for a specified number of seconds. If the lock can not be acquired within the specified time limit, will return `false`:

```go
lock := facades.Cache().Lock("foo", 10*time.Second)
// Lock acquired after waiting a maximum of 5 seconds...
if (lock.Block(5*time.Second)) {
    lock.Release()
}
```

The example above may be simplified by passing a closure to the `Block` method. When a closure is passed to this method, Goravel will attempt to acquire the lock for the specified number of seconds and will automatically release the lock once the closure has been executed:

```go
facades.Cache().Lock("foo", 10*time.Second).Block(5*time.Second, func () {
    // Lock acquired after waiting a maximum of 5 seconds...
})
```

If you would like to release a lock without respecting its current owner, you may use the `ForceRelease` method:

```go
facades.Cache().Lock("processing").ForceRelease();
```

## Adding Custom Cache Drivers

### Configuration

If you want to define a completely custom driver, you can specify the `custom` driver type in the `config/cache.go` configuration file.
Then include a `via` option to implement a `framework/contracts/cache/Driver` interface:

```go
//config/cache.go
"stores": map[string]interface{}{
    "memory": map[string]any{
        "driver": "memory",
    },
    "custom": map[string]interface{}{
        "driver": "custom",
        "via":    &Logger{},
    },
},
```

### Implement Custom Driver

Implement `contracts/cache.Driver`; the file can live in `app/extensions`. The driver embeds `Repository` and adds the store-level operations:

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

`Repository` holds `Get`, `Put`, `Forget`, `Flush`, `Remember` and the other item operations. A driver that cannot support tags can return itself from `Tags`, but it has no tag isolation: `Flush()` on a tagged view clears the whole store. See the [contract](https://github.com/goravel/framework/blob/master/contracts/cache/cache.go) for the full method list.
