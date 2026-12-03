# Inertia

[[toc]]

## 简介

[Inertia.js](https://inertiajs.com) 让你用服务端路由构建单页应用。Goravel 从控制器返回 Inertia 响应，客户端渲染对应的页面组件，不需要单独的 API。`goravel/inertia` 包把 Inertia 接入 Goravel 的 HTTP、会话、验证和 Vite 流程。

## 安装

安装扩展包：

```shell
./artisan package:install github.com/goravel/inertia
```

这会注册服务提供者和 `Inertia()` facade。然后生成前端脚手架：

```shell
./artisan inertia:install
```

默认使用 Vue 3。传入 `--stack=react` 使用 React：

```shell
./artisan inertia:install --stack=react
```

该命令会创建 `config/inertia.go`、`resources/inertia/app.gohtml` 根模板、`resources/js` 下的 JavaScript 应用、示例页面和控制器，以及 `app/http/middleware/handle_inertia_requests.go`。它还会把会话和 Inertia 中间件加入 `routes/web.go`。传入 `--force` 覆盖已存在的文件。

安装前端依赖并启动两个进程：

```shell
npm install
npm run dev
```

```shell
go run .
```

## 渲染页面

使用 `facades.Inertia().Render()` 返回 Inertia 响应。组件名对应 `resources/js/Pages` 下的页面：

```go
func (r *UserController) Index(ctx http.Context) http.Response {
  var users []models.User
  if err := facades.Orm().Query().Find(&users); err != nil {
    return ctx.Response().InternalServerError()
  }

  return facades.Inertia().Render(ctx, "Users/Index", map[string]any{
    "users": users,
  })
}
```

`Users/Index` 渲染 `resources/js/Pages/Users/Index.vue`，React 应用则为 `.tsx`。客户端构建和根模板中的资源标签使用 [Vite](vite.md)。

## 共享数据

每个页面共享的数据来自 `app/http/middleware/handle_inertia_requests.go` 中的 `share()`。它每个请求运行一次，因此可以读取会话：

```go
func share(ctx http.Context) map[string]any {
  return map[string]any{
    "user": ctx.Request().Session().Get("user"),
  }
}
```

生成的 `HandleInertiaRequests()` 中间件会注册这个函数。请在同一个路由组保留会话中间件；Inertia 用于 Web 路由，不用于 API 路由。

在服务提供者中，可以使用 `ShareFunc` 提供依赖请求的数据，使用 `Share` 提供启动时固定的值：

```go
func (r *ServiceProvider) Boot(app foundation.Application) {
  facades.Inertia().Share("appName", "My App")
  facades.Inertia().ShareFunc("user", func(ctx http.Context) any {
    return ctx.Request().Session().Get("user")
  })
}
```

扩展包默认也会共享 `appName`。

## 请求属性

facade 会把 Inertia 的请求属性加入传给 `Render()` 的数据：

| 方法 | 行为 |
| --- | --- |
| `Defer(ctx, key, fn, group...)` | 首次渲染后加载。 |
| `Optional(ctx, key, fn)` | 仅在部分重新加载时求值。 |
| `Always(ctx, key, fn)` | 每次响应都包含，包括部分重新加载。 |
| `Merge(ctx, key, fn, matchOn...)` | 客户端浅合并该值。 |
| `DeepMerge(ctx, key, fn, matchOn...)` | 客户端深合并该值。 |
| `Prepend(ctx, key, fn, matchOn...)` | 合并时把新值放在前面。 |
| `Scroll(ctx, key, prop)` | 为无限滚动提供分页信息。 |
| `Once(ctx, key, fn)` | 只发送一次，之后由客户端缓存。 |

```go
func (r *FeedController) Index(ctx http.Context) http.Response {
  facades.Inertia().Defer(ctx, "stats", func() any {
    return loadStats()
  })
  facades.Inertia().Merge(ctx, "posts", func() any {
    return nextPage()
  }, "id")

  return facades.Inertia().Render(ctx, "Feed", nil)
}
```

## 重定向、Flash 和验证

内部重定向使用 `Redirect()`，外部 URL 使用 `Location()`。从 `PUT`、`PATCH` 或 `DELETE` 发起的重定向使用 `303`，浏览器会用 `GET` 跟随：

```go
return facades.Inertia().Redirect(ctx, "/contact")
return facades.Inertia().Location(ctx, "https://example.com")
```

中间件会把会话 flash 和验证错误共享为 `props.flash` 和 `props.errors`。使用会话写入 flash，或使用 `FlashErrors` 传入验证错误：

```go
func (r *ContactController) Store(ctx http.Context) http.Response {
  validator, err := ctx.Request().Validate(map[string]any{
    "email": "required|email",
  })
  if err != nil || validator.Fails() {
    facades.Inertia().FlashErrors(ctx, validator.Errors())
    return facades.Inertia().Redirect(ctx, "/contact")
  }

  ctx.Request().Session().Flash("success", "Saved!")

  return facades.Inertia().Redirect(ctx, "/contact")
}
```

`Flash(ctx, data)` 把一个 map 合并到 `props.flash`，`Error(ctx, key, value)` 添加一个错误。

## 服务端渲染

SSR 默认关闭；SSR 服务器不可达时会回退到客户端渲染。可以在 `config/inertia.go` 或环境变量中启用：

```ini
INERTIA_SSR=true
INERTIA_SSR_URL=http://127.0.0.1:13714/render
INERTIA_SSR_TIMEOUT=5
```

构建并启动 SSR 服务器：

```shell
npm run build:ssr
npm run ssr
```

然后带上 `INERTIA_SSR=true` 运行 Go 服务器。`ssr_timeout` 是 Goravel 等待 SSR 后改为客户端渲染的秒数。

## 配置

`config/inertia.go` 保存扩展包设置：

| 键 | 默认值 | 描述 |
| --- | --- | --- |
| `root_view` | `resources/inertia/app.gohtml` | 根模板。 |
| `version` | Vite manifest 哈希 | `X-Inertia-Version` 使用的资源版本；仅后端部署后可设置它以强制客户端刷新。 |
| `ssr` | `false` | 启用服务端渲染。 |
| `ssr_url` | `http://127.0.0.1:13714/render` | SSR 渲染端点。 |
| `ssr_timeout` | `5` | SSR 回退到客户端渲染前等待的秒数。 |
| `flash_keys` | `success,error,warning,info,message` | 复制到 `props.flash` 的会话键。 |

Vite 路径仍保存在 `config/vite.go`。构建目录、hot 文件和 manifest 参见 [Vite](vite.md)。

完整 API 参见 [`contracts/inertia.go`](https://github.com/goravel/inertia/blob/master/contracts/inertia.go)。客户端用法参见 [Inertia.js 文档](https://inertiajs.com)。
