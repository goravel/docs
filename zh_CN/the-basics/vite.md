# 资源打包 (Vite)

[[toc]]

## 简介

[Vite](https://vite.dev) 在开发和生产环境中打包 CSS 和 JavaScript。Goravel 提供 Vite 集成：一组供视图使用的模板函数，以及一个把资源构建到 Goravel 读取位置的插件。

Vite 开发服务器运行时，视图函数会把每个标签指向它，从而获得热模块替换。生产构建后，同样的函数会通过 Vite 的 manifest 解析构建后的文件。

## 安装

Vite 在 `goravel/goravel` 应用中默认已安装，可以直接使用。`goravel/goravel-lite` 未包含它，请使用 `package:install` 命令安装 Vite facade：

```shell
go run . artisan package:install Vite
```

这会创建 `config/vite.go` 并在 `bootstrap/providers.go` 中注册服务提供者。

安装 Vite 和 Goravel 插件：

```shell
npm install --save-dev vite goravel-vite-plugin
```

在项目根目录创建 `vite.config.js`：

```js
import { defineConfig } from 'vite';
import goravel from 'goravel-vite-plugin';

export default defineConfig({
  plugins: [goravel({ refresh: true })],
});
```

插件会向应用询问构建路径和视图引用的入口，因此不需要在 `vite.config.js` 中重复它们。选项说明参见[插件 README](https://github.com/goravel/vite-plugin)。

## 加载资源

使用视图中的 `{{ vite }}` 加载入口，例如应用的 CSS 和 JavaScript：

```html
// resources/views/welcome.tmpl
{{ define "welcome.tmpl" }}
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    {{ vite "resources/css/app.css" "resources/js/app.js" }}
  </head>
  <body>
    <h1>Hello, {{ .name }}</h1>
  </body>
</html>
{{ end }}
```

`{{ vite }}` 会为每个入口渲染样式表、模块预加载和模块脚本标签。传给它的文件必须是入口：Vite 可以构建的源文件，而不是 `public` 中的文件。

使用 `{{ viteAsset }}` 加载单个构建资源的 URL：

```html
<img src="{{ viteAsset "resources/images/logo.svg" }}" alt="Goravel" />
```

页面使用 React 和 `@vitejs/plugin-react` 时，在文档头部添加一次刷新前导代码：

```html
{{ viteReactRefresh }}
```

## 别名

入口或资源可以使用别名。插件会把项目中每个指向项目内部的 `resolve.alias` 交给框架：

```html
{{ vite "@/app.js" }}                  <!-- resources/js/app.js -->
{{ viteAsset "@/../images/logo.svg" }} <!-- resources/images/logo.svg -->
```

## 开发和生产

开发时，在 Go 服务器旁边运行 Vite 开发服务器：

```shell
npm run dev
```

Vite 会把地址写入 hot 文件。该文件存在时，`{{ vite }}` 和 `{{ viteAsset }}` 会指向开发服务器。

部署前构建资源：

```shell
npm run build
```

Vite 会把它们写入 `public/build`。像 `public/` 的其他内容一样提供该目录，例如使用静态路由：

```go
facades.Route().Static("build", "./public/build")
```

## 配置

`config/vite.go` 保存 Vite 和插件共享的路径：

```go
func init() {
  config := facades.Config()
  config.Add("vite", map[string]any{
    // `vite build` 写入的目录，位于 public 目录内。
    "build_directory": "build",
    // 开发服务器地址文件，位于 public 目录内。
    "hot_file": "hot",
    // `vite build` 写入的 manifest，相对于构建目录。
    "manifest": ".vite/manifest.json",
    // 视图之外使用的入口和资源。
    "inputs": []string{"resources/inertia/app.ts"},
    "assets": []string{"resources/images/logo.svg"},
  })
}
```

Inertia 应用有自己的入口和根模板，参见 [Inertia](#inertia)。

`inputs` 和 `assets` 用于没有视图通过 `{{ vite }}` 或 `{{ viteAsset }}` 调用的文件。插件会把它们与视图中找到的入口合并。

`vite:inputs` 命令以 JSON 打印合并结果，也就是插件读取的内容：

```shell
go run . artisan vite:inputs
```

对于无法运行应用的构建，请保存命令输出并传给插件的 `discovered` 选项。该命令也可以用来检查插件会构建什么。

## 内联资源

`facades.Vite().Content()` 返回构建资源的内容，以便内联到页面中：

```go
svg, err := facades.Vite().Content("resources/images/logo.svg")
```

内容始终从构建结果读取，不会来自开发服务器。

## 在生产环境提供资源

生产构建会写出新的 manifest 和新的文件名，因此每次部署都会产生新的 URL。有两个设置决定这些 URL 指向哪里，以及已缓存的页面如何得知它们变了。

### 避免过期的资源 URL

`ManifestHash()` 返回构建 manifest 的哈希；开发服务器运行或 manifest 无法读取时返回空字符串。可以用它在新构建后刷新缓存：

```go
version := facades.Vite().ManifestHash()
```

manifest 变化时该值也会变化，因此嵌入它的页面可以安全缓存。

### 从 CDN 获取 URL

如果资源由 CDN 提供，在 `config/app.go` 中设置 `app.asset_url`：

```go
"asset_url": config.Env("ASSET_URL", ""),
```

Vite 函数会为每个构建 URL 添加该前缀。留空则从应用主机提供资源。

## Inertia

[Inertia.js](https://inertiajs.com) 适合把页面渲染交给客户端、同时把路由、验证和会话保留在服务端的应用。Goravel 从控制器返回 Inertia 响应，客户端渲染对应的页面组件，不需要单独的 API。`goravel/inertia` 包把 Inertia 接入 Goravel 的 HTTP、会话、验证和 Vite 流程。

### 安装 Inertia

安装扩展包：

```shell
go run . artisan package:install github.com/goravel/inertia
```

这会注册服务提供者和 `Inertia()` facade。然后生成前端脚手架：

```shell
go run . artisan inertia:install
```

默认使用 Vue 3。传入 `--stack=react` 使用 React：

```shell
go run . artisan inertia:install --stack=react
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

### Inertia 配置

`config/inertia.go` 保存扩展包设置：

| 键 | 默认值 | 描述 |
| --- | --- | --- |
| `root_view` | `resources/inertia/app.gohtml` | 根模板。 |
| `version` | Vite manifest 哈希 | `X-Inertia-Version` 使用的资源版本；仅后端部署后可设置它以强制客户端刷新。 |
| `ssr` | `false` | 启用服务端渲染。 |
| `ssr_url` | `http://127.0.0.1:13714/render` | SSR 渲染端点。 |
| `ssr_timeout` | `5` | SSR 回退到客户端渲染前等待的秒数。 |
| `flash_keys` | `success,error,warning,info,message` | 复制到 `props.flash` 的会话键。 |

### 渲染页面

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

`Users/Index` 渲染 `resources/js/Pages/Users/Index.vue`，React 应用则为 `.tsx`。客户端构建和根模板中的资源标签使用[加载资源](#加载资源)中的函数。

### 共享数据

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

### 请求属性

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

### 重定向、Flash 和验证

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

### 服务端渲染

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

完整 API 参见 [`contracts/inertia.go`](https://github.com/goravel/inertia/blob/master/contracts/inertia.go)。客户端用法参见 [Inertia.js 文档](https://inertiajs.com)。

## 限制

Vite 集成覆盖资源的构建和加载，不提供预取、CSP nonce 或 Vite 宏。也没有在测试中用桩替换 Vite 的开关。

完整 API 参见 [`contracts/vite`](https://github.com/goravel/framework/blob/master/contracts/vite/vite.go)。
