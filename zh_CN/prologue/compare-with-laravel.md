---
aside: false
---

# 与 Laravel 对比

Goravel 沿用了 Laravel 的结构，因此概念、门面以及大部分方法名都是相通的。 下面的表格先展示同一件事在 Laravel 和 Goravel 中的写法，再对比 Goravel 与 [Laravel Go](https://laravel.com/go)（Laravel 官方团队推出的 Go 框架）。

## 与 Laravel 对比

| 功能 | <Brand laravel /> Laravel | <Brand goravel /> Goravel |
| --- | --- | --- |
| [Artisan 命令行](../digging-deeper/artisan-console.md) | `php artisan key:generate` | `go run . artisan key:generate` |
| [用户认证](../security/authentication.md) | `Auth::login($user)` | `facades.Auth(ctx).Login(&user)` |
| [用户授权](../security/authorization.md) | `Gate::allows('update-post', $post)` | `facades.Gate().Allows("update-post", map[string]any{"post": post})` |
| [缓存](../digging-deeper/cache.md) | `Cache::put('key', 'value', 60)` | `facades.Cache().Put("key", "value", time.Minute)` |
| [Carbon](../digging-deeper/helpers.md) | `Carbon::now()->addDays(1)` | `carbon.Now().AddDays(1)` |
| [自定义配置](../getting-started/configuration.md) | `config('app.name')` | `facades.Config().GetString("app.name")` |
| [Crypt](../security/encryption.md) | `Crypt::encryptString('text')` | `facades.Crypt().EncryptString("text")` |
| [数据库](../database/getting-started.md) | `DB::table('users')->get()` | `facades.DB().Table("users").Get(&users)` |
| [事件系统](../digging-deeper/event.md) | `OrderShipped::dispatch()` | `facades.Event().Dispatch(&events.OrderShipped{})` |
| [数据工厂](../orm/factories.md) | `User::factory()->make()` | `facades.Orm().Factory().Make(&user)` |
| [文件存储](../digging-deeper/filesystem.md) | `Storage::put('file.txt', 'content')` | `facades.Storage().Put("file.txt", "content")` |
| [Hash](../security/hashing.md) | `Hash::make('password')` | `facades.Hash().Make("password")` |
| [HTTP 客户端](../digging-deeper/http-client.md) | `Http::get('https://example.com')` | `facades.Http().Get("https://example.com")` |
| [本地化](../digging-deeper/localization.md) | `__('messages.welcome')` | `facades.Lang(ctx).Get("messages.welcome")` |
| [日志](../the-basics/logging.md) | `Log::info('message')` | `facades.Log().Info("message")` |
| [邮件](../digging-deeper/mail.md) | `Mail::to('user@example.com')->send(new OrderShipped())` | `facades.Mail().To([]string{"user@example.com"}).Send()` |
| [数据库迁移](../database/migrations.md) | `php artisan migrate` | `go run . artisan migrate` |
| [Mock](../testing/mock.md) | `Cache::shouldReceive('get')` | `mock.Factory().Cache()` |
| [ORM](../orm/getting-started.md) | `User::find(1)` | `facades.Orm().Query().Find(&user, 1)` |
| [扩展包开发](../digging-deeper/package-development.md) | `$this->loadViewsFrom($path, 'courier')` | `facades.View().LoadViewsFrom("/path/to/package/views")` |
| [进程](../digging-deeper/processes.md) | `Process::run('ls -la')` | `facades.Process().Run("ls", "-la")` |
| [队列](../digging-deeper/queues.md) | `SendEmail::dispatch()` | `facades.Queue().Job(&jobs.SendEmail{}, []queue.Arg{}).Dispatch()` |
| [速率限制](../the-basics/routing.md#rate-limiting) | `RateLimiter::for('global', ...)` | `facades.RateLimiter().For("global", ...)` |
| [路由](../the-basics/routing.md) | `Route::get('/', [Controller::class, 'index'])` | `facades.Route().Get("/", controller.Index)` |
| [数据填充](../database/seeding.md) | `$this->call([UserSeeder::class])` | `facades.Seeder().Call([]seeder.Seeder{&UserSeeder{}})` |
| [Session](../the-basics/session.md) | `session(['key' => 'value'])` | `ctx.Request().Session().Put("key", "value")` |
| [任务调度](../digging-deeper/task-scheduling.md) | `Schedule::command('emails:send')->daily()` | `facades.Schedule().Command("emails:send").Daily()` |
| [测试](../testing/getting-started.md) | `$this->get('/tasks')` | `s.Http(s.T()).Get("/tasks")` |
| [表单验证](../the-basics/validation.md) | `$request->validate([...])` | `ctx.Request().ValidateRequest(&storePost)` |
| [视图](../the-basics/views.md) | `view('welcome')` | `ctx.Response().View().Make("welcome.tmpl")` |
| [Vite](../the-basics/vite.md) | `@vite('resources/js/app.js')` | `&#123;&#123; vite "resources/js/app.js" &#125;&#125;` |
| [Inertia](../the-basics/vite.md#inertia) | `return Inertia::render('Welcome')` | `facades.Inertia().Render(ctx, "Welcome", nil)` |
| [Grpc](../the-basics/grpc.md) | <Brand laravel no /> 未内置 | `facades.Grpc().Connect("user")` |
| [Telemetry](../digging-deeper/telemetry.md) | <Brand laravel no /> 未内置 | `facades.Telemetry().Tracer("app").Start(ctx, "order.process")` |
| [通知](../digging-deeper/notifications.md) | `Notification::send($user, new OrderShipped())` | `facades.Notification().Send(user, &notifications.OrderShipped{})` |
| [广播](../digging-deeper/broadcasting.md) | `Broadcast::channel('channel', ...)` | `facades.Broadcast().Channel("channel", ...)` |
| Livewire | `<livewire:counter />` | <Brand goravel no /> 暂未支持 |

## 与 Laravel Go 对比

Laravel Go 是 Laravel 官方团队推出的 Go 框架，于 2026 年 12 月发布 Beta 版。Goravel 是一个独立项目。Laravel Go 直接构建在 `net/http` 之上，通过 `context.Context` 传递依赖。Goravel 在 Gin 或 Fiber 之上使用门面和服务容器。两者的导入路径也不同：Laravel Go 使用 `go.laravel.com/`，Goravel 使用 `github.com/goravel/framework/`。

### 概览

| 方面 | <Brand laravel /> Laravel Go | <Brand goravel /> Goravel |
| --- | --- | --- |
| 维护者 | Laravel 团队 | Goravel 社区 |
| 状态 | Beta | 稳定版 |
| HTTP 基础 | `net/http` | Gin（默认）或 Fiber |
| 依赖传递 | 通过 `context.Context` 传递 | 门面和服务容器 |
| ORM | 内置 ORM，使用普通结构体 | 通过 `facades.Orm()` 使用 GORM |
| 数据库 | PostgreSQL、MySQL、MariaDB、SQLite | PostgreSQL、MySQL、SQL Server、SQLite |
| 队列 | 数据库、Redis、SQS | `sync`、database、Redis、Kafka |
| Inertia | 新应用内置 | 官方 `goravel/inertia` 扩展包 |
| 持久化工作流 | 内置 | <Brand goravel no /> 未内置 |
| gRPC | <Brand laravel no /> 未内置 | `facades.Grpc()` |
| Telemetry | <Brand laravel no /> 未内置 | `facades.Telemetry()` |
| 命令行 | `laravel` | `go run . artisan` |

### 常见任务

下表展示了同一件事在两个 Go 框架中的写法。

| 功能 | <Brand laravel /> Laravel Go | <Brand goravel /> Goravel |
| --- | --- | --- |
| [路由](../the-basics/routing.md) | `route.Get("/users", users.Index)` | `facades.Route().Get("/", controller.Index)` |
| [表单验证](../the-basics/validation.md) | `r.Validate[StorePost]()` | `ctx.Request().ValidateRequest(&storePost)` |
| [缓存](../digging-deeper/cache.md) | `cache.Put(r, "key", "value", time.Minute)` | `facades.Cache().Put("key", "value", time.Minute)` |
| [数据库](../database/getting-started.md) | `db.Select[models.User](r, "select * from users")` | `facades.DB().Table("users").Get(&users)` |
| [ORM](../orm/getting-started.md) | `model.Find[models.User](r, id)` | `facades.Orm().Query().Find(&user, 1)` |
| [队列](../digging-deeper/queues.md) | `queue.Dispatch(r, jobs.SendEmail{})` | `facades.Queue().Job(&jobs.SendEmail{}, []queue.Arg{}).Dispatch()` |
| [数据库迁移](../database/migrations.md) | `laravel migrate` | `go run . artisan migrate` |
| [邮件](../digging-deeper/mail.md) | `mail.To(customer).Send(r, mails.OrderShipped{Order: order})` | `facades.Mail().To([]string{"user@example.com"}).Send()` |
| [用户认证](../security/authentication.md) | `auth.Attempt(r, email, password, remember)` | `facades.Auth(ctx).Login(&user)` |
| [任务调度](../digging-deeper/task-scheduling.md) | `s.Command("emails:send").Daily()` | `facades.Schedule().Command("emails:send").Daily()` |
| [测试](../testing/getting-started.md) | `tests.New(t).Get("/tasks").AssertOK()` | `s.Http(s.T()).Get("/tasks")` |
| [Inertia](../the-basics/vite.md#inertia) | `inertia.Render("Welcome")` | `facades.Inertia().Render(ctx, "Welcome", nil)` |
