# 模块

[[toc]]

## 简介

模块是一个 Go 包，用来组织一个功能：它的路由、视图、翻译、配置、迁移等。模块化应用把每个功能放在自己的目录中，而不是分散在 `app`、`routes`、`resources` 和 `config` 里。

没有模块的应用和以前一样构建。模块支持是可选的。

## 创建模块

准备应用：

```shell
./artisan module:init
```

这会创建 `modules/`、`bootstrap/modules.go`，并在 `bootstrap/app.go` 的 `foundation.Setup()` 中添加 `WithModules(Modules)`。再次运行只会报告已存在的内容。

创建模块：

```shell
./artisan make:module Blog
```

模块会写入 `modules/blog`，并列在 `bootstrap/modules.go` 中：

```go
package bootstrap

import (
  "github.com/goravel/framework/contracts/module"

  "goravel/modules/blog"
)

func Modules() []module.Module {
  return []module.Module{
    &blog.Module{},
  }
}
```

生成的模块实现了所有能力，但方法为空。删除模块不需要的部分。

## 定义模块

`Name()` 是唯一必需的方法。它必须唯一并使用 kebab-case：

```go
package blog

type Module struct{}

func (m *Module) Name() string {
  return "blog"
}
```

其他能力都是可选接口。实现 `Routes()` 注册路由，实现 `Views()` 提供视图，实现 `Migrations()` 贡献迁移，等等。完整列表参见 [`contracts/module`](https://github.com/goravel/framework/blob/master/contracts/module/module.go)。

一个包含路由和内嵌视图的模块：

```go
// modules/blog/module.go
package blog

import (
  "embed"

  "github.com/goravel/framework/contracts/module"

  "goravel/modules/blog/routes"
)

//go:embed resources/views
var views embed.FS

type Module struct{}

func (m *Module) Name() string {
  return "blog"
}

func (m *Module) Routes() {
  routes.Web()
}

func (m *Module) Views() module.Files {
  return module.FS(views)
}
```

```go
// modules/blog/routes/web.go
package routes

import (
  "github.com/goravel/framework/facades"

  "goravel/modules/blog/http/controllers"
)

func Web() {
  facades.Route().Get("/blog", controllers.NewPostController().Index)
}
```

`Dependencies()` 指定必须在此模块之前注册的模块。名称无效、重复或存在循环依赖时，应用会在启动时停止。

## 名称作用域

模块名称会为其资源划定作用域，因此两个模块可以使用相同的文件名和配置键：

| 资源 | 作用域 |
| --- | --- |
| 配置 | `modules.blog`，或 `facades.Config().Module("blog")` |
| 视图 | `blog/index.tmpl`，从模块的 `resources/views` 读取 |
| 翻译 | 分组 `blog/messages` |
| Vite | 模块有 `resources/js` 时使用别名 `@blog` |
| 静态文件 | 由模块在 `Static()` 中选择 |

模块视图通过带模块前缀的名称渲染：

```go
ctx.Response().View().Make("blog/index.tmpl", map[string]any{
  "title": facades.Lang(ctx).Get("blog/messages.title"),
})
```

## 在模块中生成文件

给用于生成文件的 `make:*` 命令传入 `--module`，文件会写入模块而不是应用。`make:module` 和 `make:package` 不定义该标志：

```shell
./artisan make:controller PostController --module=blog
./artisan make:model Post --module=blog
```

文件会使用模块的包和导入路径。命令、任务、迁移、填充和提供者还会被添加到模块对应的方法中。第三方模块会被拒绝。

## 查看和发布模块

列出已注册模块的目录、依赖、能力、Vite 入口和静态前缀：

```shell
./artisan module:list
```

添加 `--json` 可获得机器可读的列表。

第三方模块可能附带 Vite 和 Tailwind 必须从磁盘读取的文件。构建前把它们复制到项目中：

```shell
./artisan module:publish
./artisan module:publish --module=blog
```

## HTTP 驱动

gin 和 fiber 驱动不知道模块的存在。模块通过 Route facade 注册路由，因此两种驱动都可以使用。

完整模块 API 参见 [`contracts/module`](https://github.com/goravel/framework/blob/master/contracts/module/module.go)。
