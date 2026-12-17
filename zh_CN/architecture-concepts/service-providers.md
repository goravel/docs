# 服务提供者

## 简介

内核启动过程中最重要的是加载 服务提供者。 应用程序下的所有 `ServiceProvider` 都在 `bootstrap/providers.go` 文件中进行配置。

首先，内核会先调用所有服务提供者的 `Register` 方法。 所有服务提供者均被注册后，再次调用所有服务提供者的 `Boot` 方法。

服务提供者是 Goravel 生命周期中的关键。 服务提供者使框架可以包含各种组件，例如路由、数据库、队列、缓存等。

## 创建服务提供者

服务提供者包含`Register`和`Boot`方法。 在 `Register` 方法中，你只应该将实例绑定到[服务容器](./service-container.md)中。 不要在 `Register` 方法中注册任何事件监听器、路由或其他任何功能组件，请在 `Boot` 方法中实现。

```bash
go run . artisan make:provider YourServiceProviderName
```

artisan CLI可以通过`make:provider`命令生成一个新的提供者。 新的服务提供商将自动注册在 `bootstrap/providers.go::Providers()` 函数中，并且该函数将由 `WithProviders` 调用。

```go
func Boot() contractsfoundation.Application {
	return foundation.Setup().
		WithProvders(Providers).
		WithConfig(config.Boot).
		Create()
}
```

## 依赖关系

`ServiceProvider` 提供了一个可选方法 `Relationship() binding.Relationship`，用于声明依赖关系。设置了该方法的 `ServiceProvider` 不依赖于注册顺序，而未设置该方法的 `ServiceProvider` 将最后注册，例如：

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

`ServiceProvider` 也可以实现 `Runners` 接口，在应用程序启动时运行一些代码。 它通常用于启动/关闭在 `ServiceProvider` 中定义的服务。 例如：`Route`、`Schedule`、`Queue` 等。 你无需在 `main.go` 中使用 `Runners` 启动或关闭这些服务，Goravel 会你自动处理。

`Runner` 包含三个方法：`ShouldRun()`、`Run()` 和 `Shutdown()`。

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

下面是一个在 `ServiceProvider` 中定义 `HTTPRunner` 的示例，用于启动和关闭 HTTP 服务器。它的签名为 `goravel:http`，意味着可以通过 [app.disabled_runners](../getting-started/configuration.md#禁用-runners) 配置选项在 `app.Start()` 中选择性地禁用它。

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

你可以在 `bootstrap/app.go::WithRunners` 函数中注册自己的 `Runner`，以便在应用程序启动时运行一些代码。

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

## 重置包状态

如果你的包在多次调用之间缓存状态，在应用重建时必须清掉这份缓存，否则下一个测试会从上一次测试留下的数据开始。如果你的包持有包级别的状态，例如缓存，可以在它的 `ServiceProvider` 中添加 `FlushState` 方法来重置该状态。应用程序刷新时 Goravel 会调用它，例如测试中调用 `facades.App().Refresh()` 时。该方法是可选的，现有的 `ServiceProvider` 无需任何修改。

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

Goravel 提供三种重置应用程序的方式：

| 方法 | 作用 | 调用 `FlushState` |
| --- | --- | --- |
| `facades.App().Fresh()` | 丢弃已解析的门面实例（配置除外），下次使用时重新创建。 | 否 |
| `facades.App().Refresh()` | 执行 `Fresh`，然后重新注册并启动所有 `ServiceProvider`。修改配置后使用。 | 是 |
| `facades.App().Restart()` | 停止 [Runners](#runners)，执行 `Refresh`，然后重新启动 Runners。 | 是 |

注意事项：

- 只重置你自己的状态，不要依赖其他 `ServiceProvider` 的状态或重置顺序。你可以读取配置，但不要解析其他门面。
- 状态已经为空时，调用也必须正常工作。
- 只在没有其他代码使用应用程序时调用 `Refresh`，并且不要复用刷新之前解析出的门面、客户端或连接。
