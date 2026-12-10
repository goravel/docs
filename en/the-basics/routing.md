# Routing

## Introduction

The Goravel routing module can be operated by `facades.Route()`.

## HTTP Driver

Goravel uses [gin](https://github.com/gin-gonic/gin) as its default HTTP driver. To use other drivers, configure them in the `config/http.go` file. The official default supports [gin](https://github.com/gin-gonic/gin) and [fiber](https://github.com/gofiber/fiber).

| Driver | Link                                                                 |
| ------ | -------------------------------------------------------------------- |
| Gin    | [https://github.com/goravel/gin](https://github.com/goravel/gin)     |
| Fiber  | [https://github.com/goravel/fiber](https://github.com/goravel/fiber) |

## Default Routing File

To define routing files, simply navigate to the `routes` directory. By default, the framework utilizes a sample route located in `routes/web.go` and it is registered in the `bootstrap/app.go::WithRouting` function.

If you require more precise management, you can add routing files to the `routes` directory and register them in the `bootstrap/app.go::WithRouting` function as well.

```go
func Boot() contractsfoundation.Application {
	return foundation.Setup().
		WithRouting(func() {
	      routes.Web()
	    }).
		WithConfig(config.Boot).
		Create()
}
```

## Get Routes List

Use the `route:list` command to view routes list:

```shell
go run . artisan route:list
```

### Routing Methods

| Methods    | Action                                |
| ---------- | ------------------------------------- |
| Group      | [Group Routing](#group-routing)       |
| Prefix     | [Routing Prefix](#routing-prefix)     |
| Domain     | [Domain Routing](#domain-routing)     |
| ServeHTTP  | [HTTP Tests](../testing/http-tests.md)   |
| Get        | [Basic Routing](#basic-routing)       |
| Post       | [Basic Routing](#basic-routing)       |
| Put        | [Basic Routing](#basic-routing)       |
| Delete     | [Basic Routing](#basic-routing)       |
| Patch      | [Basic Routing](#basic-routing)       |
| Options    | [Basic Routing](#basic-routing)       |
| Any        | [Basic Routing](#basic-routing)       |
| Resource   | [Resource Routing](#resource-routing) |
| Static     | [File Routing](#file-routing)         |
| StaticFile | [File Routing](#file-routing)         |
| StaticFS   | [File Routing](#file-routing)         |
| Middleware         | [Middleware](#middleware)                   |
| WithoutMiddleware  | [Without Middleware](#without-middleware)   |
| GetRoutes          | [Get All Routes](#get-all-routes)           |
| Name       | [Set Route Name](#set-route-name)     |
| Info       | [Get Route Info](#get-route-info)     |

## Basic Routing

`Get`, `Post` and the other verb methods register a route for one HTTP method, while `Any` answers every method:

```go
facades.Route().Get("/", func(ctx http.Context) http.Response {
  return ctx.Response().Json(http.StatusOK, http.Json{
    "Hello": "Goravel",
  })
})
facades.Route().Post("/", userController.Show)
facades.Route().Put("/", userController.Show)
facades.Route().Delete("/", userController.Show)
facades.Route().Patch("/", userController.Show)
facades.Route().Options("/", userController.Show)
facades.Route().Any("/", userController.Show)
```

## Routing Parameters

A segment in braces captures part of the path, and `Input` reads the captured value:

```go
facades.Route().Get("/input/{id}", func(ctx http.Context) http.Response {
  return ctx.Response().Success().Json(http.Json{
    "id": ctx.Request().Input("id"),
  })
})
```

Detail [Request](./request.md)

## Set Route Name

`Name` gives a route a name, and `Info` finds that route again by it:

```go
facades.Route().Get("users", userController.Index).Name("users.index")
```

## Resource Routing

`Resource` registers the REST routes for a controller in one call:

```go
import "github.com/goravel/framework/contracts/http"

resourceController := NewResourceController()
facades.Route().Resource("/resource", resourceController)

type ResourceController struct{}
func NewResourceController () *ResourceController {
  return &ResourceController{}
}
// GET /resource
func (c *ResourceController) Index(ctx http.Context) {}
// GET /resource/{id}
func (c *ResourceController) Show(ctx http.Context) {}
// POST /resource
func (c *ResourceController) Store(ctx http.Context) {}
// PUT /resource/{id}
func (c *ResourceController) Update(ctx http.Context) {}
// DELETE /resource/{id}
func (c *ResourceController) Destroy(ctx http.Context) {}
```

## Group Routing

`Group` registers a set of routes through a callback, so they share middleware and attributes:

```go
facades.Route().Group(func(router route.Router) {
  router.Get("group/{id}", func(ctx http.Context) http.Response {
    return ctx.Response().Success().String(ctx.Request().Query("id", "1"))
  })
})
```

## Routing Prefix

`Prefix` returns a router that puts a path segment in front of every route chained on it:

```go
facades.Route().Prefix("users").Get("/", userController.Show)
```

## Domain Routing

### Limiting Routes To A Host

You may use the `Domain` method to limit routes to requests for a given host. Routes without a domain match any host.

```go
// routes/web.go
package routes

import (
	"github.com/goravel/framework/contracts/http"
	"github.com/goravel/framework/contracts/route"

	"goravel/app/facades"
)

func Web() {
	facades.Route().Domain("admin.example.com").Group(func(router route.Router) {
		router.Get("/", func(ctx http.Context) http.Response {
			return ctx.Response().String(http.StatusOK, "admin home")
		})
	})

	facades.Route().Get("/", func(ctx http.Context) http.Response {
		return ctx.Response().String(http.StatusOK, "home")
	})
}
```

The host is matched without its port and ignoring case, so `Admin.Example.com:3000` reaches the first route. An invalid domain, such as one with a scheme, a port, a path or a `*` wildcard, panics when the routes are registered.

### Reading Domain Parameters

A label in braces, such as `{account}.example.com`, matches one label of the host. You may read its value like a route parameter, with `Route`, `Input` or `All`:

```go
// routes/web.go
package routes

import (
	"github.com/goravel/framework/contracts/http"
	"github.com/goravel/framework/contracts/route"

	"goravel/app/facades"
)

func Web() {
	facades.Route().Domain("{account}.example.com").Group(func(router route.Router) {
		router.Get("/users/{id}", func(ctx http.Context) http.Response {
			return ctx.Response().Success().Json(http.Json{
				"account": ctx.Request().Route("account"),
				"id":      ctx.Request().Route("id"),
			})
		})
	})
}
```

```text
GET http://goravel.example.com/users/1
{"account":"goravel","id":"1"}
```

The value is in lower case. A parameter matches a single label, so `a.b.example.com` doesn't match `{account}.example.com`. When a path parameter has the same name as a domain parameter, the path parameter wins.

### Which Domain Serves A Request

A request is served by the first domain that matches its host. Domains without parameters are tried first, then domains with parameters in the order they were registered, so `admin.example.com` wins over `{account}.example.com` whatever the order.

Routes on a domain take priority over routes without one. When the matching domain has no route for the path or the method, the request goes on to the routes without a domain, not to another domain.

`Info` returns the domain a route is limited to in its `Domain` field, which is empty for a route that matches any host:

```go
// routes/web.go
facades.Route().Domain("admin.example.com").Get("/users", userController.Index).Name("admin.users")

info := facades.Route().Info("admin.users")
// info.Domain: "admin.example.com", info.Path: "/users"
```

::: warning The host comes from the client
The domain is matched against the `Host` header of the request, which the client chooses. Don't use a domain as the only check before showing data that belongs to an account: check that the user may access it. To read the header in a controller, see [Retrieving The Request Host](./request.md#retrieving-the-request-host).
:::

## File Routing

`Static`, `StaticFile` and `StaticFS` serve a directory, a single file, or a whole filesystem:

```go
import "net/http"

facades.Route().Static("static", "./public")
facades.Route().StaticFile("static-file", "./public/logo.png")
facades.Route().StaticFS("static-fs", http.Dir("./public"))
```

## Middleware

`Middleware` attaches middleware to a route or to a group:

```go
import "github.com/goravel/framework/http/middleware"

facades.Route().Middleware(middleware.Cors()).Get("users", userController.Show)
```

Detail [Middleware](./middleware.md)

## Without Middleware

The `WithoutMiddleware` method allows you to exclude specific middleware from routes that would otherwise be applied by parent groups. This is useful for webhook endpoints, public APIs, or any route that should bypass certain middleware (like authentication or rate limiting).

### Route-Level Exclusion

```go
import "github.com/goravel/framework/http/middleware"

facades.Route().Middleware(middleware.Auth(), middleware.Throttle("global")).Group(func(router route.Router) {
  // This route has both middlewares
  router.Get("/dashboard", dashboardController.Index)

  // This route excludes the throttle middleware
  router.Get("/api/webhook", webhookController.Handle).
    WithoutMiddleware(middleware.Throttle("global"))
})
```

### Group-Level Exclusion

Exclude middleware for all routes within a group:

```go
facades.Route().Middleware(middleware.Auth()).
  WithoutMiddleware(middleware.Auth()).
  Group(func(router route.Router) {
    // All routes in this group bypass Auth middleware
    router.Get("/public", publicController.Index)
    router.Get("/public/{id}", publicController.Show)
  })
```

::: warning
Middleware exclusion uses the `Signature()` method to identify middlewares. Make sure each middleware returns a unique signature for `WithoutMiddleware` to work correctly. The built-in framework middlewares already provide unique signatures.
:::

## Get All Routes

`GetRoutes` returns every registered route:

```go
routes := facades.Route().GetRoutes()
```

## Get Route Info

`Info` looks a route up by the name given to `Name`:

```go
route := facades.Route().Info("users.index")
```

## Fallback Routes

Using the `Fallback` method, you may define a route that will be executed when no other route matches the incoming request.

```go
facades.Route().Fallback(func(ctx http.Context) http.Response {
  return ctx.Response().String(404, "not found")
})
```

## Rate Limiting

### Defining Rate Limiters

Goravel includes powerful and customizable rate-limiting services that you may utilize to restrict the amount of traffic for a given route or group of routes. To get started, you should define rate limiter configurations that meet your application's needs, then register them in the `bootstrap/app.go::WithCallback` function.

Rate limiters are defined using the `facades.RateLimiter()`'s `For` method. The `For` method accepts a rate limiter name and a closure that returns the limit configuration that should apply to routes that are assigned to the rate limiter. The rate limiter name may be any string you wish:

```go
func Boot() contractsfoundation.Application {
  return foundation.Setup().
    WithConfig(config.Boot).
    WithCallback(func() {
      facades.RateLimiter().For("global", func(ctx contractshttp.Context) contractshttp.Limit {
        return limit.PerMinute(1000)
      })
    }).
    Create()
}
```

If the incoming request exceeds the specified rate limit, a response with a 429 HTTP status code will automatically be returned by Goravel. If you would like to define your own response that should be returned by a rate limit, you may use the response method:

```go
facades.RateLimiter().For("global", func(ctx http.Context) http.Limit {
  return limit.PerMinute(1000).Response(func(ctx http.Context) {
    ctx.Request().AbortWithStatus(http.StatusTooManyRequests)
  })
})
```

Since rate limiter callbacks receive the incoming HTTP request instance, you may build the appropriate rate limit dynamically based on the incoming request or authenticated user:

```go
facades.RateLimiter().For("global", func(ctx contractshttp.Context) contractshttp.Limit {
  // Suppose
  if is_vip() {
    return limit.PerMinute(100)
  }

  return nil
})
```

#### Segmenting Rate Limits

Sometimes you may wish to segment rate limits by some arbitrary value. For example, you may wish to allow users to access a given route 100 times per minute per IP address. To accomplish this, you may use the `By` method when building your rate limit:

```go
facades.RateLimiter().For("global", func(ctx contractshttp.Context) contractshttp.Limit {
  if is_vip() {
    return limit.PerMinute(100).By(ctx.Request().Ip())
  }

  return nil
})
```

To illustrate this feature using another example, we can limit access to the route to 100 times per minute per authenticated user ID or 10 times per minute per IP address for guests:

```go
facades.RateLimiter().For("global", func(ctx contractshttp.Context) contractshttp.Limit {
  if userID != 0 {
    return limit.PerMinute(100).By(userID)
  }

  return limit.PerMinute(10).By(ctx.Request().Ip())
})
```

#### Multiple Rate Limits

If needed, you may return an array of rate limits for a given rate limiter configuration. Each rate limit will be evaluated for the route based on the order they are placed within the array:

```go
facades.RateLimiter().ForWithLimits("login", func(ctx contractshttp.Context) []contractshttp.Limit {
  return []contractshttp.Limit{
    limit.PerMinute(500),
    limit.PerMinute(100).By(ctx.Request().Ip()),
  }
})
```

### Attaching Rate Limiters To Routes

Rate limiters may be attached to routes or route groups using the throttle middleware. The throttle middleware accepts the name of the rate limiter you wish to assign to the route:

```go
import github.com/goravel/framework/http/middleware

facades.Route().Middleware(middleware.Throttle("global")).Get("/", func(ctx http.Context) http.Response {
  return ctx.Response().Json(200, http.Json{
    "Hello": "Goravel",
  })
})
```

## Cross-Origin Resource Sharing (CORS)

Goravel has CORS enabled by default, the configuration can be modified in `config/cors.go`.

::: tip
For more on CORS and its headers, see the [MDN web documentation on CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS#The_HTTP_response_headers).
:::
