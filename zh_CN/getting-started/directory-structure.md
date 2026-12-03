# 文件夹结构

[[toc]]

## 简介

默认的文件结构可以使你更好的开始项目推进，你也可以自由的新增文件夹，但默认文件夹不要修改。

## 文件树

```
goravel/
├── app/                        # 核心应用逻辑
│   ├── ai/                     # AI 代理和工具
│   │   ├── agents/             # AI 代理类
│   │   └── tools/              # AI 工具类
│   ├── console/                # Artisan 控制台命令
│   ├── grpc/                   # gRPC 控制器和中间件
│   ├── http/                   # HTTP 控制器和中间件
│   │   ├── controllers/        # HTTP 请求处理器
│   │   ├── middleware/         # HTTP 中间件（认证、CORS 等）
│   ├── models/                 # ORM 模型
│   └── providers/              # 服务提供者
├── bootstrap/                  # 应用引导
│   ├── app.go                  # 框架初始化
│   └── modules.go              # 已注册模块（可选）
├── config/                     # 应用配置文件
├── database/                   # 数据库相关文件
│   ├── migrations/             # 迁移文件
│   ├── seeders/                # 数据填充
├── modules/                    # 应用模块（可选）
│   └── blog/                   # 一个模块，例如 blog
├── resources/                  # 资源
│   └── views/                  # 视图
├── routes/                     # 路由
├── storage/                    # 存储
├── tests/                      # 测试
├── .air.toml                   # Air 热重载配置
├── .env.example                # 配置
├── artisan                     # Artisan 控制台入口脚本
├── go.mod                      # Go 模块依赖
├── go.sum                      # Go 模块校验
├── main.go                     # 应用入口点
```

## 自定义目录结构

你可以通过在 `bootstrap/app.go` 文件中调用 `WithPaths()` 函数来自定义目录结构。 例如，如果你想将默认的 `app` 目录更改为 `src`，可以按如下方式修改 `bootstrap/app.go` 文件：

```go
func Boot() contractsfoundation.Application {
	return foundation.Setup().
		WithPaths(func(paths configuration.Paths) {
			paths.App("src")
		}).
		WithConfig(config.Boot).
		Create()
}
```

你还可以自定义许多其他路径，例如 `Config`、`Database`、`Routes`、`Storage` 和 `Resources`。AI 生成器路径也可以通过 `Agents` 和 `Tools` 进行自定义：

```go
func Boot() contractsfoundation.Application {
    return foundation.Setup().
        WithPaths(func(paths configuration.Paths) {
            paths.Agents("internal/ai/agents")
            paths.Tools("internal/ai/tools")
        }).
        WithConfig(config.Boot).
        Create()
}
```
