# Modules

[[toc]]

## Introduction

A module is one Go package that groups a feature: its routes, views, translations, configuration, migrations and so on. A modular application keeps each feature in its own directory instead of spreading it across `app`, `routes`, `resources` and `config`.

An application without modules builds as before. Module support is optional.

## Creating A Module

Prepare the application:

```shell
./artisan module:init
```

This creates `modules/`, `bootstrap/modules.go` and adds `WithModules(Modules)` to `foundation.Setup()` in `bootstrap/app.go`. Running it again only reports what already exists.

Create a module:

```shell
./artisan make:module Blog
```

The module is written to `modules/blog` and listed in `bootstrap/modules.go`:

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

The generated module implements every capability with empty methods. Delete what the module does not need.

## Defining A Module

`Name()` is the only required method. It must be unique and kebab-case:

```go
package blog

type Module struct{}

func (m *Module) Name() string {
  return "blog"
}
```

Every other capability is an optional interface. Implement `Routes()` to register routes, `Views()` to ship views, `Migrations()` to contribute migrations, and so on. The full list is in [`contracts/module`](https://github.com/goravel/framework/blob/master/contracts/module/module.go).

A module with routes and embedded views:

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

`Dependencies()` names the modules that must be registered before this one. Module names that are invalid, duplicated or part of a cycle stop the application at boot.

## Name Scoping

The module name scopes its resources, so two modules can use the same file names and config keys:

| Resource | Scope |
| --- | --- |
| Config | `modules.blog`, or `facades.Config().Module("blog")` |
| Views | `blog/index.tmpl`, read from the module's `resources/views` |
| Translations | Group `blog/messages` |
| Vite | Alias `@blog`, when the module has `resources/js` |
| Static files | Chosen by the module in `Static()` |

A module view is rendered by its module-prefixed name:

```go
ctx.Response().View().Make("blog/index.tmpl", map[string]any{
  "title": facades.Lang(ctx).Get("blog/messages.title"),
})
```

## Scaffolding Into A Module

Pass `--module` to a scaffolding `make:*` command to write the file into a module instead of the application. `make:module` and `make:package` do not define the flag:

```shell
./artisan make:controller PostController --module=blog
./artisan make:model Post --module=blog
```

The file gets the module's package and import path. Commands, jobs, migrations, seeders and providers are also added to the module's matching method. Third-party modules are refused.

## Inspecting And Publishing Modules

List the registered modules with their directory, dependencies, capabilities, Vite entries and static prefixes:

```shell
./artisan module:list
```

Add `--json` for a machine-readable list.

A third-party module may ship files Vite and Tailwind must read from disk. Copy them into the project before building:

```shell
./artisan module:publish
./artisan module:publish --module=blog
```

## HTTP Drivers

The gin and fiber drivers do not know about modules. A module registers its routes through the Route facade, so it works with either driver.

The full module API is in [`contracts/module`](https://github.com/goravel/framework/blob/master/contracts/module/module.go).
