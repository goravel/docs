# Service Providers

## Introduction

The most important thing in the kernel boot operation is to load the `ServiceProvider`. All `ServiceProvider` under the application are configured in the `bootstrap/providers.go` file.

First, the kernel will call the `Register` method of all service providers. After all service providers have been registered, the kernel will call the `Boot` method of all `ServiceProvider` again.

The `ServiceProvider` is the key to the life cycle of Goravel. They enable the framework to contain various components, such as routing, database, queue, cache, etc.

## Create Service Provider

Service providers contain a `Register` and a `Boot` method. Within the `Register` method, you should only bind things into [the service container](./service-container.md). You should never attempt to register any event listeners, routes, or any other piece of functionality within the `Register` method, use the `Boot` method for that.

```bash
go run . artisan make:provider YourServiceProviderName
```

The Artisan CLI can generate a new provider via the `make:provider` command. The new service provider will be registered automatically in the `bootstrap/providers.go::Providers()` function and the function will be called by `WithProviders`.

```go
func Boot() contractsfoundation.Application {
	return foundation.Setup().
		WithProvders(Providers).
		WithConfig(config.Boot).
		Create()
}
```

## Dependency Relationship

`ServiceProvider` provides an optional method `Relationship() binding.Relationship`, used to declare the dependency relationship, the `ServiceProvider` that sets this method will not depend on the registration order, and the `ServiceProvider` that does not set it will be registered last, for example:

```go
type ServiceProvider struct {}

func (r *ServiceProvider) Relationship() binding.Relationship {
	return binding.Relationship{
		Bindings: []string{
			"custom",
		},
		Dependencies: []string{
			binding.Config,
		},
		ProvideFor: []string{
			binding.Cache,
		},
	}
}

func (r *ServiceProvider) Register(app foundation.Application) {
	app.Singleton("custom", func(app foundation.Application) (any, error) {
		return New()
	})
}

func (r *ServiceProvider) Boot(app foundation.Application) {}
```

## Runners

The `ServiceProvider` can also implement the `Runners` interface to run some code when the application starts. It's usually used to start/shutdown the service which is defined in the `ServiceProvider`. For example: `Route`, `Schedule`, `Queue`, etc. You don't need to start/shutdown these services with `Runners` in the `main.go` anymore, Goravel will take care of it.

A `Runner` contains three methods: `ShouldRun()`, `Run()`, and `Shutdown()`.

```go
type Runner interface {
	// ShouldRun determines whether the runner should be executed.
	ShouldRun() bool
	// Run starts the runner.
	Run() error
	// Shutdown gracefully stops the runner.
	Shutdown() error
}
```

There is an example of an `HTTPRunner` defined in the `ServiceProvider` to start and shutdown the HTTP server. Its signature is `goravel:http`, which means it can be selectively disabled from `app.Start()` via the [app.disabled_runners](../getting-started/configuration.md#disabled-runners) config option.

```go
type ServiceProvider struct {}

func (r *ServiceProvider) Register(app foundation.Application) {}

func (r *ServiceProvider) Boot(app foundation.Application) {}

func (r *ServiceProvider) Runners(app foundation.Application) []foundation.Runner {
	return []foundation.Runner{NewHTTPRunner(app.MakeConfig(), app.MakeRoute())}
}
```

```go
package http

import (
	"github.com/goravel/framework/contracts/config"
	"github.com/goravel/framework/contracts/route"
)

type HTTPRunner struct {
	config config.Config
	route  route.Route
}

func NewHTTPRunner(config config.Config, route route.Route) *HTTPRunner {
	return &HTTPRunner{
		config: config,
		route:  route,
	}
}

func (r *HTTPRunner) Signature() string {
	return "goravel:http"
}

func (r *HTTPRunner) ShouldRun() bool {
	return r.route != nil && r.config.GetString("http.default") != ""
}

func (r *HTTPRunner) Run() error {
	return r.route.Run()
}

func (r *HTTPRunner) Shutdown() error {
	return r.route.Shutdown()
}
```

You can register your own `Runner` in the `bootstrap/app.go::WithRunners` function to run some code when the application starts.

```go
func Boot() contractsfoundation.Application {
	return foundation.Setup().
		WithConfig(config.Boot).
		WithRunners(func() []foundation.Runner{
			return []foundation.Runner{
				NewYourCustomRunner(),
			}
		}).
		Create()
}
```

## Resetting Package State

A package that caches state between calls has to clear that cache when the application is rebuilt, or the next test starts on data the previous one left behind. If your package keeps package-level state, such as a cache, add a `FlushState` method to its `ServiceProvider` to reset it. Goravel calls it when the application refreshes, for example when a test calls `facades.App().Refresh()`. The method is optional, and existing providers need no change.

```go
var cache map[string]string

type ServiceProvider struct{}

func (r *ServiceProvider) Register(app foundation.Application) {}

func (r *ServiceProvider) Boot(app foundation.Application) {
	cache = make(map[string]string)
}

func (r *ServiceProvider) FlushState(app foundation.Application) {
	cache = nil
}
```

Goravel can reset the application in three ways:

| Method | What it does | Calls `FlushState` |
| --- | --- | --- |
| `facades.App().Fresh()` | Drops the resolved facade instances, except the configuration, so they are created again on next use. | No |
| `facades.App().Refresh()` | Runs `Fresh`, then registers and boots all providers again. Use it after changing the configuration. | Yes |
| `facades.App().Restart()` | Stops the [runners](#runners), runs `Refresh`, and starts the runners again. | Yes |

Keep in mind:

- Only reset your own state, and do not rely on other providers' state or on the order in which they are flushed. You may read the configuration, but do not resolve other facades.
- It must work when the state is already empty.
- Call `Refresh` only when nothing else is using the application, and do not reuse facades, clients, or connections resolved before it.
