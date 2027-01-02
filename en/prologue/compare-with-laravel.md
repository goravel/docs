---
aside: false
---

# Compare With Laravel

Goravel follows the structure of Laravel, so the concepts, the facades and most method names carry over. The tables below show the same task in Laravel and Goravel, then compare Goravel with [Laravel Go](https://laravel.com/go), the Laravel team's official Go framework.

## Compare With Laravel

| Feature | <Brand laravel /> Laravel | <Brand goravel /> Goravel |
| --- | --- | --- |
| [Artisan Console](../digging-deeper/artisan-console.md) | `php artisan key:generate` | `go run . artisan key:generate` |
| [Authentication](../security/authentication.md) | `Auth::login($user)` | `facades.Auth(ctx).Login(&user)` |
| [Authorization](../security/authorization.md) | `Gate::allows('update-post', $post)` | `facades.Gate().Allows("update-post", map[string]any{"post": post})` |
| [Cache](../digging-deeper/cache.md) | `Cache::put('key', 'value', 60)` | `facades.Cache().Put("key", "value", time.Minute)` |
| [Carbon](../digging-deeper/helpers.md) | `Carbon::now()->addDays(1)` | `carbon.Now().AddDays(1)` |
| [Config](../getting-started/configuration.md) | `config('app.name')` | `facades.Config().GetString("app.name")` |
| [Crypt](../security/encryption.md) | `Crypt::encryptString('text')` | `facades.Crypt().EncryptString("text")` |
| [DB](../database/getting-started.md) | `DB::table('users')->get()` | `facades.DB().Table("users").Get(&users)` |
| [Event](../digging-deeper/event.md) | `OrderShipped::dispatch()` | `facades.Event().Dispatch(&events.OrderShipped{})` |
| [Factory](../orm/factories.md) | `User::factory()->make()` | `facades.Orm().Factory().Make(&user)` |
| [File Storage](../digging-deeper/filesystem.md) | `Storage::put('file.txt', 'content')` | `facades.Storage().Put("file.txt", "content")` |
| [Hash](../security/hashing.md) | `Hash::make('password')` | `facades.Hash().Make("password")` |
| [HTTP Client](../digging-deeper/http-client.md) | `Http::get('https://example.com')` | `facades.Http().Get("https://example.com")` |
| [Localization](../digging-deeper/localization.md) | `__('messages.welcome')` | `facades.Lang(ctx).Get("messages.welcome")` |
| [Logging](../the-basics/logging.md) | `Log::info('message')` | `facades.Log().Info("message")` |
| [Mail](../digging-deeper/mail.md) | `Mail::to('user@example.com')->send(new OrderShipped())` | `facades.Mail().To([]string{"user@example.com"}).Send()` |
| [Migrations](../database/migrations.md) | `php artisan migrate` | `go run . artisan migrate` |
| [Mock](../testing/mock.md) | `Cache::shouldReceive('get')` | `mock.Factory().Cache()` |
| [ORM](../orm/getting-started.md) | `User::find(1)` | `facades.Orm().Query().Find(&user, 1)` |
| [Package Development](../digging-deeper/package-development.md) | `$this->loadViewsFrom($path, 'courier')` | `facades.View().LoadViewsFrom("/path/to/package/views")` |
| [Process](../digging-deeper/processes.md) | `Process::run('ls -la')` | `facades.Process().Run("ls", "-la")` |
| [Queue](../digging-deeper/queues.md) | `SendEmail::dispatch()` | `facades.Queue().Job(&jobs.SendEmail{}, []queue.Arg{}).Dispatch()` |
| [Rate Limiting](../the-basics/routing.md#rate-limiting) | `RateLimiter::for('global', ...)` | `facades.RateLimiter().For("global", ...)` |
| [Routing](../the-basics/routing.md) | `Route::get('/', [Controller::class, 'index'])` | `facades.Route().Get("/", controller.Index)` |
| [Seeder](../database/seeding.md) | `$this->call([UserSeeder::class])` | `facades.Seeder().Call([]seeder.Seeder{&UserSeeder{}})` |
| [Session](../the-basics/session.md) | `session(['key' => 'value'])` | `ctx.Request().Session().Put("key", "value")` |
| [Task Scheduling](../digging-deeper/task-scheduling.md) | `Schedule::command('emails:send')->daily()` | `facades.Schedule().Command("emails:send").Daily()` |
| [Testing](../testing/getting-started.md) | `$this->get('/tasks')` | `s.Http(s.T()).Get("/tasks")` |
| [Validation](../the-basics/validation.md) | `$request->validate([...])` | `ctx.Request().ValidateRequest(&storePost)` |
| [View](../the-basics/views.md) | `view('welcome')` | `ctx.Response().View().Make("welcome.tmpl")` |
| [Vite](../the-basics/vite.md) | `@vite('resources/js/app.js')` | `&#123;&#123; vite "resources/js/app.js" &#125;&#125;` |
| [Inertia](../the-basics/vite.md#inertia) | `return Inertia::render('Welcome')` | `facades.Inertia().Render(ctx, "Welcome", nil)` |
| [Grpc](../the-basics/grpc.md) | <Brand laravel no /> Not built in | `facades.Grpc().Connect("user")` |
| [Telemetry](../digging-deeper/telemetry.md) | <Brand laravel no /> Not built in | `facades.Telemetry().Tracer("app").Start(ctx, "order.process")` |
| [Notifications](../digging-deeper/notifications.md) | `Notification::send($user, new OrderShipped())` | `facades.Notification().Send(user, &notifications.OrderShipped{})` |
| [Broadcasting](../digging-deeper/broadcasting.md) | `Broadcast::channel('channel', ...)` | `facades.Broadcast().Channel("channel", ...)` |
| Livewire | `<livewire:counter />` | <Brand goravel no /> Not yet |

## Compare With Laravel Go

Laravel Go is the Laravel team's official Go framework, released in beta in December 2026. Goravel is an independent project. Laravel Go builds directly on `net/http` and passes dependencies through `context.Context`. Goravel uses facades and a service container over Gin or Fiber. The import paths differ too: Laravel Go uses `go.laravel.com/` and Goravel uses `github.com/goravel/framework/`.

### At A Glance

| Aspect | <Brand laravel /> Laravel Go | <Brand goravel /> Goravel |
| --- | --- | --- |
| Maintainer | Laravel team | Goravel community |
| Status | Beta | Stable |
| HTTP foundation | `net/http` | Gin (default) or Fiber |
| Dependencies | Passed through `context.Context` | Facades and a service container |
| ORM | Built-in ORM with plain structs | GORM through `facades.Orm()` |
| Databases | PostgreSQL, MySQL, MariaDB, SQLite | PostgreSQL, MySQL, SQL Server, SQLite |
| Queues | Database, Redis, SQS | `sync`, database, Redis, Kafka |
| Inertia | Built into new applications | Official `goravel/inertia` package |
| Durable workflows | Built in | <Brand goravel no /> Not built in |
| gRPC | <Brand laravel no /> Not built in | `facades.Grpc()` |
| Telemetry | <Brand laravel no /> Not built in | `facades.Telemetry()` |
| CLI | `laravel` | `go run . artisan` |

### Common Tasks

The table below shows the same task in both Go frameworks.

| Feature | <Brand laravel /> Laravel Go | <Brand goravel /> Goravel |
| --- | --- | --- |
| [Routing](../the-basics/routing.md) | `route.Get("/users", users.Index)` | `facades.Route().Get("/", controller.Index)` |
| [Validation](../the-basics/validation.md) | `r.Validate[StorePost]()` | `ctx.Request().ValidateRequest(&storePost)` |
| [Cache](../digging-deeper/cache.md) | `cache.Put(r, "key", "value", time.Minute)` | `facades.Cache().Put("key", "value", time.Minute)` |
| [DB](../database/getting-started.md) | `db.Select[models.User](r, "select * from users")` | `facades.DB().Table("users").Get(&users)` |
| [ORM](../orm/getting-started.md) | `model.Find[models.User](r, id)` | `facades.Orm().Query().Find(&user, 1)` |
| [Queue](../digging-deeper/queues.md) | `queue.Dispatch(r, jobs.SendEmail{})` | `facades.Queue().Job(&jobs.SendEmail{}, []queue.Arg{}).Dispatch()` |
| [Migrations](../database/migrations.md) | `laravel migrate` | `go run . artisan migrate` |
| [Mail](../digging-deeper/mail.md) | `mail.To(customer).Send(r, mails.OrderShipped{Order: order})` | `facades.Mail().To([]string{"user@example.com"}).Send()` |
| [Authentication](../security/authentication.md) | `auth.Attempt(r, email, password, remember)` | `facades.Auth(ctx).Login(&user)` |
| [Task Scheduling](../digging-deeper/task-scheduling.md) | `s.Command("emails:send").Daily()` | `facades.Schedule().Command("emails:send").Daily()` |
| [Testing](../testing/getting-started.md) | `tests.New(t).Get("/tasks").AssertOK()` | `s.Http(s.T()).Get("/tasks")` |
| [Inertia](../the-basics/vite.md#inertia) | `inertia.Render("Welcome")` | `facades.Inertia().Render(ctx, "Welcome", nil)` |
