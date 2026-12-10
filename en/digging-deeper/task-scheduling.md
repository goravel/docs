# Task Scheduling

## Introduction

In the past, you might need to create a cron configuration entry for each task that needed scheduling on your server. However, this approach can quickly become a pain as your task schedule is not in source control, and you have to SSH into your server to view or add/edit cron entries.

Goravel's command scheduler offers a fresh approach to managing scheduled tasks on your server. With the scheduler, you can easily and clearly define your command schedule within your Goravel application. Using the scheduler, you only need to create a single cron entry on your server.

## Defining Schedules

To schedule tasks for your application, you can define them in the `WithSchedule` function in the `bootstrap/app.go` file. Let's consider an example to understand this better. In this case, we want to schedule a closure that will run every day at midnight. Inside this closure, we will execute a database query to clear a table:

```go
func Boot() contractsfoundation.Application {
	return foundation.Setup().
		WithSchedule(func() []schedule.Event {
			return []schedule.Event{
				facades.Schedule().Call(func() {
          facades.Orm().Query().Where("1 = 1").Delete(&models.User{})
        }).Daily(),
			}
		}).
		WithConfig(config.Boot).
		Start()
}
```

### Scheduling Artisan Commands

In addition to scheduling closures, you can also schedule [Artisan commands](./artisan-console.md). For example, you may use the `Command` method to schedule an Artisan command using either the command's name or class.

```go
facades.Schedule().Command("send:emails name").Daily(),
```

### Logging Level

When `app.debug` is `true`, the console will print all logs. Otherwise, only `error` level logs will be printed.

### Schedule Frequency Options

We've already seen a few examples of how you may configure a task to run at specified intervals. However, there are many more task schedule frequencies available to assign to tasks:

| Method                   | Description                                         |
| ------------------------ | --------------------------------------------------- |
| `.Cron("* * * * *")`     | Custom Cron schedule (minutes)                     |
| `.Cron("* * * * * *")`   | Custom Cron schedule (seconds)                     |
| `.EverySecond()`         | Run the task every second                           |
| `.EveryTwoSeconds()`     | Run the task every two seconds                      |
| `.EveryFiveSeconds()`    | Run the task every five seconds                     |
| `.EveryTenSeconds()`     | Run the task every ten seconds                      |
| `.EveryFifteenSeconds()` | Run the task every fifteen seconds                  |
| `.EveryTwentySeconds()`  | Run the task every twenty seconds                   |
| `.EveryThirtySeconds()`  | Run the task every thirty seconds                   |
| `.EveryMinute()`         | Run the task every minute                           |
| `.EveryTwoMinutes()`     | Run the task every two minutes                      |
| `.EveryThreeMinutes()`   | Run the task every three minutes                    |
| `.EveryFourMinutes()`    | Run the task every four minutes                     |
| `.EveryFiveMinutes()`    | Run the task every five minutes                     |
| `.EveryTenMinutes()`     | Run the task every ten minutes                      |
| `.EveryFifteenMinutes()` | Run the task every fifteen minutes                  |
| `.EveryThirtyMinutes()`  | Run the task every thirty minutes                   |
| `.Hourly()`              | Run the task every hour                             |
| `.HourlyAt(17)`          | Run the task every hour at 17 minutes past the hour |
| `.EveryTwoHours()`       | Run the task every two hours                        |
| `.EveryThreeHours()`     | Run the task every three hours                      |
| `.EveryFourHours()`      | Run the task every four hours                       |
| `.EverySixHours()`       | Run the task every six hours                        |
| `.Daily()`               | Run the task every day at midnight                  |
| `.DailyAt("13:00")`      | Run the task every day at 13:00                     |
| `.Days(1, 3, 5)`         | Run the task every Monday, Wednesday, and Friday    |
| `.Weekdays()`            | Run the task every Monday to Friday                 |
| `.Weekends()`            | Run the task every Saturday and Sunday              |
| `.Mondays()`             | Run the task every Monday                           |
| `.Tuesdays()`            | Run the task every Tuesday                          |
| `.Wednesdays()`          | Run the task every Wednesday                        |
| `.Thursdays()`           | Run the task every Thursday                         |
| `.Fridays()`             | Run the task every Friday                           |
| `.Saturdays()`           | Run the task every Saturday                         |
| `.Sundays()`             | Run the task every Sunday                           |
| `.Weekly()`              | Run the task every week                             |
| `.Monthly()`             | Run the task every month                            |
| `.Quarterly()`           | Run the task every quarter                          |
| `.Yearly()`              | Run the task every year                             |

### Preventing Task Overlaps

By default, scheduled tasks will continue to run even if a previous instance is still running. To prevent this, use the following methods:

| Method                   | Description            |
| ------------------------ | ---------------------- |
| `.SkipIfStillRunning()`  | Skip if still running  |
| `.DelayIfStillRunning()` | Delay if still running |

```go
facades.Schedule().Command("send:emails name").EveryMinute().SkipIfStillRunning()
facades.Schedule().Command("send:emails name").EveryMinute().DelayIfStillRunning()
```

### Running Tasks On One Server

::: warning
This feature takes a lock in the default cache, so every server must share that cache. Use a shared driver such as [redis](./cache.md) as the default cache driver. The `memory` driver will not work, because each server has its own.
:::

If your application's scheduler runs on multiple servers, you can ensure that a scheduled job is executed on only one of them. For example, let's say you have a scheduled task that generates a new report every Friday night. If the task scheduler runs on three worker servers, the scheduled task will run on all three servers and create the report three times. This is not ideal!

To prevent this, use the `OnOneServer` method when defining the scheduled task, which will make sure that the task runs on only one server. The first server to receive the task will secure an atomic lock on the job, preventing other servers from executing the same task at the same time:

```go
facades.Schedule().Command("report:generate").Daily().OnOneServer()
```

Scheduled closures must be assigned a name if they are intended to be run on one server:

```go
facades.Schedule().Call(func() {
  fmt.Println("goravel")
}).Daily().OnOneServer().Name("goravel")
```

### Timezone

A task may evaluate its cron expression in another timezone:

```go
facades.Schedule().Command("reports:send").DailyAt("09:00").Timezone("America/Santiago")
```

The value is an IANA timezone such as `America/Santiago` or `Asia/Shanghai`. Without it, the schedule uses the application timezone. A task with an unknown timezone is not registered.

## Running The Scheduler

The scheduler is started automatically when calling `Start()` in the `main.go` file. It runs as a long-lived worker and is equivalent to `schedule:work`:

```shell
go run . artisan schedule:work
```

For an external trigger that starts a short-lived process every minute, use `schedule:run`. It runs the events due in the current minute once and exits, with a non-zero status when an event fails:

```shell
* * * * * cd /app && ./main artisan schedule:run
```

`schedule:run` does not block. A deployment that used it as the long-running scheduler must switch to `schedule:work`.

Both commands support `OnOneServer`, `SkipIfStillRunning`, `DelayIfStillRunning` and task hooks. `schedule:run` skips `@every` expressions longer than a minute because they have no fixed point in the current minute.

## Task Hooks

You may run code around a scheduled task with `Before`, `After`, `OnSuccess` and `OnFailure`:

```go
facades.Schedule().Command("reports:send").DailyAt("09:00").
  Before(func() {
    facades.Log().Info("sending reports")
  }).
  OnSuccess(func() {
    facades.Log().Info("reports sent")
  }).
  OnFailure(func(err error) {
    facades.Log().Error(err)
  }).
  After(func() {
    facades.Log().Info("reports task finished")
  })
```

`Before` callbacks run before the task. `After`, `OnSuccess` and `OnFailure` run afterwards in the order they were registered; each receives no argument except `OnFailure`, which receives the task's error. A panic in a `Before` callback stops the task and skips every other hook. A panic in a later callback is logged and the remaining callbacks still run.

## View All Tasks

You can use the `schedule:list` command to view all tasks:

```shell
go run . artisan schedule:list
```
