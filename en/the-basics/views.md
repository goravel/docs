# Views

## Introduction

Of course, it's not practical to return entire HTML document strings directly from your routes and controllers. Thankfully, views provide a convenient way to place all of our HTML in separate files. Views separate your controller / application logic from your presentation logic and are stored in the `resources/views` directory.

## Creating & Rendering Views

When using the Goravel default template `html/template`, you can create views by adding a file with the `.tmpl` extension in the application `resources/views` directory.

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

After creating the view, you can use the `View` method to return the view from a route or controller in the application:

```go
facades.Route().Get("/", func(ctx http.Context) http.Response {
  return ctx.Response().View().Make("welcome.tmpl", map[string]any{
    "name": "Goravel",
  })
})
```

### Nested View Directories

Views may also be nested within subdirectories of the `resources/views` directory. For example, if your view is stored at `resources/views/admin/profile.tmpl`, you can return it from one of your application's routes or controllers, note that the view needs to be defined as `define "admin/profile.tmpl"` as shown below:

```go
// resources/views/admin/profile.tmpl
{{ define "admin/profile.tmpl" }}
<h1>Welcome to the Admin Panel</h1>
{{ end }}

ctx.Response().View().Make("admin/profile.tmpl", map[string]any{
  "name": "Goravel",
})
```

A view is named by its path relative to the view root, not by its file name. A nested file without a `define` block is `admin/profile.tmpl`; `profile.tmpl` no longer matches it.

### Creating The First Available View

Using the `First` method, you can use the first view that exists in a given array of views. This may be useful if your application or package allows views to be customized or overwritten:

```go
ctx.Response().View().First([]string{"custom/admin.tmpl", "admin.tmpl"}, map[string]any{
  "name": "Goravel",
})
```

### Determining If A View Exists

If you need to determine if a view exists, you can use the `facades.View()` method. It checks `resources/views/` as well as any directories registered with `LoadViewsFrom`:

```go
if facades.View().Exists("welcome.tmpl") {
  // ...
}
```

## Reusing A Page Shell Across Views

A page shell is two or more partial files plus a page view that pulls them in. The `<!DOCTYPE>`, the `<head>` and the closing tags live in the partials, and each partial is a file whose `define` name is its own path:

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

The page view includes both with `template`, and passes `.` to each:

```html
// resources/views/dashboard.tmpl
{{ define "dashboard.tmpl" }}
  {{ template "partials/header.tmpl" . }}
  <h1>Welcome, {{ .user.Name }}</h1>
  {{ template "partials/footer.tmpl" . }}
{{ end }}
```

The controller returns the page view, never a partial:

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
The `.` in `{{ template "partials/header.tmpl" . }}` hands the page's data to the partial, which is how `{{ .title }}` resolves inside the header.
:::

::: tip
A partial is a view like any other. It needs its own file, and its `define` name is its path from `resources/views`.
:::

## Registering Views From Packages

Extension packages may register their own view directory using the `LoadViewsFrom` method. This allows packages to provide default views without cluttering the user's `resources/views` directory:

```go
// In an extension package's service_provider.go
func (r *ServiceProvider) Boot(app foundation.Application) {
    facades.View().LoadViewsFrom("/path/to/package/views")
}
```

When a view is rendered, the application's `resources/views` directory takes priority — users can override any package view by creating a file with the same name in `resources/views`. If the view is not found there, the registered package view directories are searched in registration order as fallbacks.

The `Exists` method also checks registered package view paths in addition to `resources/views/`.

### Embedded Views

A package can embed its views in the binary and register them as a filesystem:

```go
//go:embed views
var views embed.FS

func (r *ServiceProvider) Boot(app foundation.Application) {
  facades.View().LoadViewsFromFS(views, "views")
}
```

The second argument is the root inside the filesystem. Template names are relative to it, so `layouts/app.tmpl` comes from `views/layouts/app.tmpl`. Pass `"."` to use the whole filesystem.

The search order is the same as above: `resources/views`, then directories registered with `LoadViewsFrom`, then filesystems registered with `LoadViewsFromFS`, each in registration order.

## Rendering Views Outside A Request

`facades.View().Make()` returns a template that you can render to a string, without an HTTP request:

```go
html, err := facades.View().Make("reports/show.tmpl", map[string]any{
  "Title": "User report",
}).With("User", user).Render()
```

`First()` returns the first view that can be rendered from a list:

```go
html, err := facades.View().First([]string{
  "pages/home.tmpl",
  "pages/fallback.tmpl",
}, map[string]any{
  "Title": "Home",
}).Render()
```

Rendering outside a request means request-bound values such as `csrf_token` are not available.

## Passing Data To Views

As you saw in the previous examples, you may pass an array of data to views to make that data available to the view. Please note, the format of the passed data needs to change according to the template driver used, in the following example, using the default `html/template` driver:

```go
facades.Route().Get("/", func(ctx http.Context) http.Response {
  return ctx.Response().View().Make("welcome.tmpl", map[string]any{
    "name": "Goravel",
  })
})
```

### Sharing Data With All Views

Occasionally, you may need to share data with all views that are rendered by your application. You may do so using the `Share` function in `facades.View()`. Typically, you should place calls to the `Share` function in the `bootstrap/app.go::WithCallback` function:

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

## CSRF Token Middleware

This middleware can be applied to routes to ensure that requests are coming from authenticated sources to against Cross-Site Request Forgery (CSRF) attacks.

::: v-pre
1. Register the middleware (`github.com/goravel/framework/http/middleware::VerifyCsrfToken(exceptPaths)`) to global or a specific route.
2. Add `{{ .csrf_field }}` (which renders `<input type="hidden" name="_token" value="{{ .csrf_token }}" />`) to your form in the view file, or add `X-CSRF-TOKEN={{ .csrf_token }}` to your request header to include the CSRF token.
3. The middleware will automatically verify the token on form submission.
:::

## Register Custom Functions And Delims

Register template functions for the application with `WithViewFuncs` in `bootstrap/app.go`. The callback runs after every service provider has booted, so it may use facades:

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

A package can register functions with `facades.View().AddFuncs()`. Functions registered later override earlier ones with the same name, and the application's functions override a package's.

Custom delimiters stay in the driver's `template` callback, configured in `http.drivers.*.template`.

### Custom Delimiters

For the gin driver:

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

For the fiber driver:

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

## Custom Template Engines

You can create your own custom template engines by implementing the `render.HTMLRender` interface of gin or the `fiber.Views` interface of fiber. After creating your custom engine, you can register it to the configuration `http.drivers.*.template`.

## Bundling Assets

When your views load CSS or JavaScript, use the [Vite](vite.md) integration to build and load the assets.

## Advanced Features

`http/template` is the default template engine, you can refer to the official documentation for more advanced features: https://pkg.go.dev/html/template.
