# Vite

[[toc]]

## 简介

[Vite](https://vite.dev) 在开发和生产环境中打包 CSS 和 JavaScript。Goravel 提供 Vite 集成：一组供视图使用的模板函数，以及一个把资源构建到 Goravel 读取位置的插件。

Vite 开发服务器运行时，视图函数会把每个标签指向它，从而获得热模块替换。生产构建后，同样的函数会通过 Vite 的 manifest 解析构建后的文件。

## 安装

安装 Vite 服务提供者和 facade：

```shell
./artisan package:install Vite
```

这会创建 `config/vite.go` 并在 `bootstrap/providers.go` 中注册服务提供者。

安装 Vite 和 Goravel 插件：

```shell
npm install --save-dev vite goravel-vite-plugin
```

在项目根目录创建 `vite.config.js`：

```js
import { defineConfig } from 'vite';
import goravel from 'goravel-vite-plugin';

export default defineConfig({
  plugins: [goravel({ refresh: true })],
});
```

插件会向应用询问构建路径和视图引用的入口，因此不需要在 `vite.config.js` 中重复它们。选项说明参见[插件 README](https://github.com/goravel/vite-plugin)。

## 加载资源

使用视图中的 `{{ vite }}` 加载入口，例如应用的 CSS 和 JavaScript：

```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    {{ vite "resources/css/app.css" "resources/js/app.js" }}
  </head>
  <body>
    {{ template "content" . }}
  </body>
</html>
```

`{{ vite }}` 会为每个入口渲染样式表、模块预加载和模块脚本标签。传给它的文件必须是入口：Vite 可以构建的源文件，而不是 `public` 中的文件。

使用 `{{ viteAsset }}` 加载单个构建资源的 URL：

```html
<img src="{{ viteAsset "resources/images/logo.svg" }}" alt="Goravel" />
```

页面使用 React 和 `@vitejs/plugin-react` 时，在文档头部添加一次刷新前导代码：

```html
{{ viteReactRefresh }}
```

## 开发和生产

开发时，在 Go 服务器旁边运行 Vite 开发服务器：

```shell
npm run dev
```

Vite 会把地址写入 hot 文件。该文件存在时，`{{ vite }}` 和 `{{ viteAsset }}` 会指向开发服务器。

部署前构建资源：

```shell
npm run build
```

Vite 会把它们写入 `public/build`。像 `public/` 的其他内容一样提供该目录，例如使用静态路由：

```go
facades.Route().Static("build", "./public/build")
```

## 配置

`config/vite.go` 保存 Vite 和插件共享的路径：

```go
func init() {
  config := facades.Config()
  config.Add("vite", map[string]any{
    // `vite build` 写入的目录，位于 public 目录内。
    "build_directory": "build",
    // 开发服务器地址文件，位于 public 目录内。
    "hot_file": "hot",
    // `vite build` 写入的 manifest，相对于构建目录。
    "manifest": ".vite/manifest.json",
    // 视图之外使用的入口和资源。
    "inputs": []string{"resources/inertia/app.ts"},
    "assets": []string{"resources/images/logo.svg"},
  })
}
```

Inertia 应用有自己的入口和根模板，参见 [Inertia](inertia.md)。

`inputs` 和 `assets` 用于没有视图通过 `{{ vite }}` 或 `{{ viteAsset }}` 调用的文件。插件会把它们与视图中找到的入口合并。

`vite:inputs` 命令以 JSON 打印合并结果，也就是插件读取的内容：

```shell
./artisan vite:inputs
```

对于无法运行应用的构建，请保存命令输出并传给插件的 `discovered` 选项。该命令也可以用来检查插件会构建什么。

## 别名

入口或资源可以使用别名。插件会把项目中每个指向项目内部的 `resolve.alias` 交给框架：

```html
{{ vite "@/app.js" }}                  <!-- resources/js/app.js -->
{{ viteAsset "@/../images/logo.svg" }} <!-- resources/images/logo.svg -->
```

模块会得到以它命名的别名 `@blog`，也可以声明更多别名。模块别名规则参见[模块](../architecture-concepts/modules.md)。

## 内联资源

`facades.Vite().Content()` 返回构建资源的内容，以便内联到页面中：

```go
svg, err := facades.Vite().Content("resources/images/logo.svg")
```

内容始终从构建结果读取，不会来自开发服务器。

## 资源版本

`ManifestHash()` 返回构建 manifest 的哈希；开发服务器运行或 manifest 无法读取时返回空字符串。可以用它在新构建后刷新缓存：

```go
version := facades.Vite().ManifestHash()
```

manifest 变化时该值也会变化，因此嵌入它的页面可以安全缓存。

## 资源 URL

如果资源由 CDN 提供，在 `config/app.go` 中设置 `app.asset_url`：

```go
"asset_url": config.Env("ASSET_URL", ""),
```

Vite 函数会为每个构建 URL 添加该前缀。留空则从应用主机提供资源。

## 限制

本版本覆盖资源的构建和加载，不提供服务端渲染、预取、CSP nonce 或 Vite 宏。也没有在测试中用桩替换 Vite 的开关。

完整 API 参见 [`contracts/vite`](https://github.com/goravel/framework/blob/master/contracts/vite/vite.go)。
