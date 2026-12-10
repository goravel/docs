# 视图

## 简介

当然，直接从路由和控制器返回整个 HTML 文档字符串是不切实际的。 值得庆幸的是，视图提供了一种方便的方式来将我们所有的 HTML 放在单独的文件中。 视图将你的控制器 / 应用程序逻辑与你的表现逻辑分开并存储在 `resources/views` 目录中。

## 创建和渲染视图

使用框架默认模版 `html/template` 时，可以通过在应用程序 `resources/views` 目录中放置具有 `.tmpl` 扩展名的文件来创建视图。

```html
// resources/views/welcome.tmpl
{{ define "welcome.tmpl" }}
<html>
  <body>
  <h1>Hello, {{ .name }}</h1>
  </body>
</html>
{{ end }}
```

创建视图后，可以使用 `View` 方法从应用程序的某个路由或控制器返回视图：

```go
facades.Route().Get("/", func(ctx http.Context) http.Response {
  return ctx.Response().View().Make("welcome.tmpl", map[string]any{
    "name": "Goravel",
  })
})
```

### 嵌套视图目录

视图也可以嵌套在目录 `resources/views` 的子目录中。 例如，如果视图存储在 `resources/views/admin/profile.tmpl`，你可以从应用程序的路由或控制器中返回它，注意视图需要定义为 `define "admin/profile.tmpl"`，如下所示：

```go
// resources/views/admin/profile.tmpl
{{ define "admin/profile.tmpl" }}
<h1>Welcome to the Admin Panel</h1>
{{ end }}

ctx.Response().View().Make("admin/profile.tmpl", map[string]any{
  "name": "Goravel",
})
```

视图的名称是相对于视图根目录的路径，而不是文件名。没有 `define` 块的嵌套文件是 `admin/profile.tmpl`；`profile.tmpl` 不再匹配它。

### 使用第一个可用视图

使用 `View` 的 `First` 方法，你可以使用给定数组视图中第一个存在的视图。 如果你的应用程序或开发的第三方包允许定制或覆盖视图，这会非常有用：

```go
ctx.Response().View().First([]string{"custom/admin.tmpl", "admin.tmpl"}, map[string]any{
  "name": "Goravel",
})
```

### 判断视图文件是否存在

如果需要判断视图文件是否存在，可以使用 `facades.View()` 方法。它会检查 `resources/views/` 目录以及通过 `LoadViewsFrom` 注册的任何目录：

```go
if facades.View().Exists("welcome.tmpl") {
  // ...
}
```

## 在各视图间复用页面框架

页面框架由两个或更多部分视图文件组成，再由一个页面视图把它们引入。`<!DOCTYPE>`、`<head>` 和结束标签放在部分视图中，每个部分视图都是一个文件，其 `define` 名称就是它自己的路径：

```html
// resources/views/partials/header.tmpl
{{ define "partials/header.tmpl" }}
<!DOCTYPE html>
<html lang="en">
  <head>
    <title>{{ .title }}</title>
  </head>
  <body>
{{ end }}
```

```html
// resources/views/partials/footer.tmpl
{{ define "partials/footer.tmpl" }}
  </body>
</html>
{{ end }}
```

页面视图用 `template` 引入两者，并把 `.` 传给它们：

```html
// resources/views/dashboard.tmpl
{{ define "dashboard.tmpl" }}
  {{ template "partials/header.tmpl" . }}
  <h1>Welcome, {{ .user.Name }}</h1>
  {{ template "partials/footer.tmpl" . }}
{{ end }}
```

控制器返回页面视图，而不是部分视图：

```go
// app/http/controllers/dashboard_controller.go
package controllers

import (
	"github.com/goravel/framework/contracts/http"

	"goravel/app/facades"
	"goravel/app/models"
)

func (r *DashboardController) Show(ctx http.Context) http.Response {
	var user models.User
	if err := facades.Orm().Query().Find(&user, 1); err != nil {
		return ctx.Response().String(http.StatusInternalServerError, err.Error())
	}

	return ctx.Response().View().Make("dashboard.tmpl", map[string]any{
		"title": "Dashboard",
		"user":  user,
	})
}
```

::: v-pre
`{{ template "partials/header.tmpl" . }}` 中的 `.` 把页面的数据交给部分视图，头部里的 `{{ .title }}` 因此能取到值。
:::

::: tip
部分视图和其他视图一样。它需要自己的文件，`define` 名称是它在 `resources/views` 下的路径。
:::

## 从包注册视图

扩展包可以使用 `LoadViewsFrom` 方法注册自己的视图目录。这使得包能够提供默认视图，而不会污染用户的 `resources/views` 目录：

```go
// 在扩展包的 service_provider.go 中
func (r *ServiceProvider) Boot(app foundation.Application) {
    facades.View().LoadViewsFrom("/path/to/package/views")
}
```

渲染视图时，应用程序的 `resources/views` 目录具有优先权——用户可以在 `resources/views` 中创建同名文件来覆盖任何包视图。如果在此目录中未找到视图，则会按注册顺序在已注册的包视图目录中进行回退搜索。

`Exists` 方法除了检查 `resources/views/` 外，也会检查已注册的包视图路径。

### 内嵌视图

包可以把视图嵌入二进制文件，并注册为文件系统：

```go
//go:embed views
var views embed.FS

func (r *ServiceProvider) Boot(app foundation.Application) {
  facades.View().LoadViewsFromFS(views, "views")
}
```

第二个参数是文件系统中的根目录。模板名称相对于它，所以 `layouts/app.tmpl` 来自 `views/layouts/app.tmpl`。传入 `"."` 使用整个文件系统。

搜索顺序与上面相同：`resources/views`，然后是通过 `LoadViewsFrom` 注册的目录，最后是通过 `LoadViewsFromFS` 注册的文件系统，各自按注册顺序。

## 在请求之外渲染视图

`facades.View().Make()` 返回一个模板，可以在没有 HTTP 请求的情况下渲染为字符串：

```go
html, err := facades.View().Make("reports/show.tmpl", map[string]any{
  "Title": "User report",
}).With("User", user).Render()
```

`First()` 会从列表中返回第一个可以渲染的视图：

```go
html, err := facades.View().First([]string{
  "pages/home.tmpl",
  "pages/fallback.tmpl",
}, map[string]any{
  "Title": "Home",
}).Render()
```

在请求之外渲染意味着 `csrf_token` 等请求绑定的值不可用。

## 向视图传递数据

正如你在前面的示例中看到的，你可以将数据数组传递给视图，以使该数据可用于视图。 请注意，传递的数据格式需要根据所使用的模版驱动而变化，在下面例子中，使用默认的 `html/template` 驱动：

```go
facades.Route().Get("/", func(ctx http.Context) http.Response {
  return ctx.Response().View().Make("welcome.tmpl", map[string]any{
    "name": "Goravel",
  })
})
```

### 与所有视图共享数据

有时，你可能需要与应用程序呈现的所有视图共享数据， 可以使用 `facades.View()` 中的 `Share` 函数。 通常，你应该将 `Share` 函数的调用放在 `bootstrap/app.go::WithCallback` 函数中：

```go
func Boot() contractsfoundation.Application {
  return foundation.Setup().
    WithConfig(config.Boot).
    WithCallback(func() {
      facades.View().Share("key", "value")
    }).
    Create()
}
```

## CSRF 令牌中间件

此中间件可应用于路由，以确保请求来自经过身份验证的来源，以防范跨站请求伪造（CSRF）攻击。

::: v-pre

1. 将中间件（`github.com/goravel/framework/http/middleware::VerifyCsrfToken(exceptPaths)`）注册到全局或特定路由。
2. 在视图文件中向表单添加 `{{ .csrf_field }}`（会渲染为 `<input type="hidden" name="_token" value="{{ .csrf_token }}" />`），或在请求头中添加 `X-CSRF-TOKEN={{ .csrf_token }}` 以包含 CSRF 令牌。
3. 中间件将在表单提交时自动验证令牌。
   :::

## 注册自定义函数和分隔符

在 `bootstrap/app.go` 中通过 `WithViewFuncs` 为应用注册模板函数。回调会在所有服务提供者启动后运行，因此可以使用 facade：

```go
func Boot() contractsfoundation.Application {
  return foundation.Setup().
    WithViewFuncs(func() template.FuncMap {
      return template.FuncMap{
        "upper": strings.ToUpper,
      }
    }).
    WithConfig(config.Boot).
    Create()
}
```

包可以通过 `facades.View().AddFuncs()` 注册函数。后注册的函数会覆盖同名的先前函数，应用函数会覆盖包函数。

自定义分隔符仍保留在驱动的 `template` 回调中，配置在 `http.drivers.*.template`。

### 自定义分隔符

对于 gin 驱动：

```go
// config/http.go
import (
  "html/template"

  "github.com/gin-gonic/gin/render"
  "github.com/goravel/gin"
)

"template": func() (render.HTMLRender, error) {
  return gin.NewTemplate(gin.RenderOptions{
    Delims: &gin.Delims{
      Left:  "{{",
      Right: "}}",
    },
    FuncMap: template.FuncMap{
      // Add custom template functions here
    },
  })
},
```

用于 fiber 驱动：

```go
// config/http.go
import (
  "github.com/gofiber/fiber/v2"
  "github.com/gofiber/template"
  "github.com/gofiber/template/html/v2"
  "github.com/goravel/framework/support/path"
)

"template": func() (fiber.Views, error) {
  engine := &html.Engine{
    Engine: template.Engine{
      Left:       "{{",
      Right:      "}}",
      Directory:  path.Resource("views"),
      Extension:  ".tmpl",
      LayoutName: "embed",
      // Add custom template functions here
      Funcmap:    make(map[string]interface{}),
    },
  }

  engine.AddFunc(engine.LayoutName, func() error {
    return fmt.Errorf("layoutName called unexpectedly")
  })
  return engine, nil
},
```

## 自定义模板引擎

你可以通过实现 gin 的 `render.HTMLRender` 接口或者 fiber 的 `fiber.Views` 接口来创建自己的自定义模板引擎。 在创建自定义引擎后，你可以将它注册到配置 `http.drivers.*.template` 。

## 打包资源

当视图需要加载 CSS 或 JavaScript 时，使用 [Vite](vite.md) 集成来构建和加载资源。

## 高级功能

模板引擎默认由 `http/template` 驱动，你可以参考其官方文档获取更多高级功能：https://pkg.go.dev/html/template
