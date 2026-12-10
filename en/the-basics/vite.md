# Asset Bundling

[[toc]]

## Introduction

[Vite](https://vite.dev) bundles your CSS and JavaScript for development and production. Goravel ships a Vite integration: a template function set for your views and a plugin that builds the assets where Goravel reads them.

While the Vite dev server runs, the view functions point every tag at it and you get hot module replacement. After a production build, the same functions resolve the built files through Vite's manifest.

## Installation

Vite is installed by default in the `goravel/goravel` application, so you can start using it right away. `goravel/goravel-lite` does not include it; install the facade with the `package:install` command:

```shell
go run . artisan package:install Vite
```

This creates `config/vite.go` and registers the provider in `bootstrap/providers.go`.

Install Vite and the Goravel plugin:

```shell
npm install --save-dev vite goravel-vite-plugin
```

Create `vite.config.js` in the project root:

```js
import { defineConfig } from 'vite';
import goravel from 'goravel-vite-plugin';

export default defineConfig({
  plugins: [goravel({ refresh: true })],
});
```

The plugin asks the application for its build paths and for the entries your views reference. You do not repeat them in `vite.config.js`. The [plugin README](https://github.com/goravel/vite-plugin) covers the options.

## Loading Assets

Load an entry, such as your application's CSS and JavaScript, with `{{ vite }}` in a view:

```html
// resources/views/welcome.tmpl
{{ define "welcome.tmpl" }}
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    {{ vite "resources/css/app.css" "resources/js/app.js" }}
  </head>
  <body>
    <h1>Hello, {{ .name }}</h1>
  </body>
</html>
{{ end }}
```

`{{ vite }}` renders the stylesheet, module preload and module script tags for every entry. A file passed to it must be an entry: a source file Vite can build, not a file inside `public`.

Load the URL of a single built asset with `{{ viteAsset }}`:

```html
<img src="{{ viteAsset "resources/images/logo.svg" }}" alt="Goravel" />
```

When the page uses React with `@vitejs/plugin-react`, add the refresh preamble once in the document head:

```html
{{ viteReactRefresh }}
```

## Aliases

An entry or asset may use an alias. The plugin hands the framework every `resolve.alias` that points inside the project:

```html
{{ vite "@/app.js" }}                  <!-- resources/js/app.js -->
{{ viteAsset "@/../images/logo.svg" }} <!-- resources/images/logo.svg -->
```

## Development And Production

During development, run the Vite dev server next to your Go server:

```shell
npm run dev
```

Vite writes its address to the hot file. While that file exists, `{{ vite }}` and `{{ viteAsset }}` point at the dev server.

Before deploying, build the assets:

```shell
npm run build
```

Vite writes them to `public/build`. Serve that directory like the rest of `public/`, for example with a static route:

```go
facades.Route().Static("build", "./public/build")
```

## Configuration

`config/vite.go` holds the paths Vite and the plugin share:

```go
func init() {
  config := facades.Config()
  config.Add("vite", map[string]any{
    // The directory `vite build` writes to, inside the public directory.
    "build_directory": "build",
    // The dev server's address file, inside the public directory.
    "hot_file": "hot",
    // The manifest `vite build` writes, relative to the build directory.
    "manifest": ".vite/manifest.json",
    // Entries and assets used outside views.
    "inputs": []string{"resources/inertia/app.ts"},
    "assets": []string{"resources/images/logo.svg"},
  })
}
```

An Inertia app has its own entry point and root template; see [Inertia](#inertia).

`inputs` and `assets` are for files no view calls `{{ vite }}` or `{{ viteAsset }}` with. The plugin merges them with the entries it finds in your views.

The `vite:inputs` command prints the merged result as JSON, which is what the plugin reads:

```shell
go run . artisan vite:inputs
```

For a build that cannot run the application, save the command output and pass it to the plugin's `discovered` option. The command also shows what the plugin will build.

## Inlining Assets

`facades.Vite().Content()` returns the content of a built asset, for inlining it into the page:

```go
svg, err := facades.Vite().Content("resources/images/logo.svg")
```

Content is always read from the build. It does not come from the dev server.

## Serving Assets In Production

A production build writes a new manifest with new file names, so each deploy produces new URLs. Two settings decide where those URLs point and how a cached page learns that they changed.

### Avoiding Stale Asset URLs

`ManifestHash()` returns a hash of the build manifest, or an empty string while the dev server runs or the manifest cannot be read. Use it to bust caches after a new build:

```go
version := facades.Vite().ManifestHash()
```

The value changes when the manifest changes, so a page that embeds it can be cached safely.

### Taking URLs From A CDN

If your assets are served from a CDN, set `app.asset_url` in `config/app.go`:

```go
"asset_url": config.Env("ASSET_URL", ""),
```

The Vite functions prefix every built URL with it. Leave it empty to serve assets from the application host.

## Inertia

[Inertia.js](https://inertiajs.com) is for an application that wants its pages rendered on the client while routing, validation and sessions stay on the server. Goravel returns an Inertia response from a controller, and the client renders the matching page component without a separate API. The `goravel/inertia` package wires Inertia into Goravel's HTTP, session, validation and Vite flow.

### Installing Inertia

Install the package:

```shell
go run . artisan package:install github.com/goravel/inertia
```

This registers the service provider and the `Inertia()` facade. Then scaffold the frontend:

```shell
go run . artisan inertia:install
```

Vue 3 is the default. Use `--stack=react` for React:

```shell
go run . artisan inertia:install --stack=react
```

The command creates `config/inertia.go`, the root template at `resources/inertia/app.gohtml`, the JavaScript app under `resources/js`, demo pages and controllers, and `app/http/middleware/handle_inertia_requests.go`. It also adds the session and Inertia middleware to `routes/web.go`. Pass `--force` to overwrite existing files.

Install the frontend dependencies and start both processes:

```shell
npm install
npm run dev
```

```shell
go run .
```

### Inertia Configuration

`config/inertia.go` holds the package settings:

| Key | Default | Description |
| --- | --- | --- |
| `root_view` | `resources/inertia/app.gohtml` | The root template. |
| `version` | Vite manifest hash | Asset version for `X-Inertia-Version`; set it to force a reload after a backend-only deploy. |
| `ssr` | `false` | Enable server-side rendering. |
| `ssr_url` | `http://127.0.0.1:13714/render` | The SSR render endpoint. |
| `ssr_timeout` | `5` | Seconds before SSR falls back to client rendering. |
| `flash_keys` | `success,error,warning,info,message` | Session keys copied into `props.flash`. |

### Rendering Pages

Return an Inertia response with `facades.Inertia().Render()`. The component name maps to a page under `resources/js/Pages`:

```go
func (r *UserController) Index(ctx http.Context) http.Response {
  var users []models.User
  if err := facades.Orm().Query().Find(&users); err != nil {
    return ctx.Response().InternalServerError()
  }

  return facades.Inertia().Render(ctx, "Users/Index", map[string]any{
    "users": users,
  })
}
```

`Users/Index` renders `resources/js/Pages/Users/Index.vue`, or `.tsx` in a React app. Use the functions in [Loading Assets](#loading-assets) for the client build and the asset tags in the root template.

### Shared Props

Props shared with every page come from `share()` in `app/http/middleware/handle_inertia_requests.go`. It runs once per request, so it can read the session:

```go
func share(ctx http.Context) map[string]any {
  return map[string]any{
    "user": ctx.Request().Session().Get("user"),
  }
}
```

The scaffolded `HandleInertiaRequests()` middleware registers this function. Keep the session middleware on the same route group; Inertia is for web routes, not API routes.

From a service provider, use `ShareFunc` for a request-aware prop and `Share` for a value fixed at boot:

```go
func (r *ServiceProvider) Boot(app foundation.Application) {
  facades.Inertia().Share("appName", "My App")
  facades.Inertia().ShareFunc("user", func(ctx http.Context) any {
    return ctx.Request().Session().Get("user")
  })
}
```

The package also shares `appName` by default.

### Request Props

The facade adds Inertia's request props to the props passed to `Render()`:

| Method | Behavior |
| --- | --- |
| `Defer(ctx, key, fn, group...)` | Loaded after the first render. |
| `Optional(ctx, key, fn)` | Evaluated only on partial reloads. |
| `Always(ctx, key, fn)` | Present on every response, including partial reloads. |
| `Merge(ctx, key, fn, matchOn...)` | The client shallow-merges the value. |
| `DeepMerge(ctx, key, fn, matchOn...)` | The client deep-merges the value. |
| `Prepend(ctx, key, fn, matchOn...)` | Merges, putting new values first. |
| `Scroll(ctx, key, prop)` | Provides pagination metadata for infinite scroll. |
| `Once(ctx, key, fn)` | Sent once, then cached by the client. |

```go
func (r *FeedController) Index(ctx http.Context) http.Response {
  facades.Inertia().Defer(ctx, "stats", func() any {
    return loadStats()
  })
  facades.Inertia().Merge(ctx, "posts", func() any {
    return nextPage()
  }, "id")

  return facades.Inertia().Render(ctx, "Feed", nil)
}
```

### Redirects, Flash And Validation

Use `Redirect()` for internal redirects and `Location()` for an external URL. A redirect from `PUT`, `PATCH` or `DELETE` uses `303`, so the browser follows it with a `GET`:

```go
return facades.Inertia().Redirect(ctx, "/contact")
return facades.Inertia().Location(ctx, "https://example.com")
```

Session flash messages and validation errors are shared as `props.flash` and `props.errors` by the middleware. Flash a key with the session, or pass validation errors with `FlashErrors`:

```go
func (r *ContactController) Store(ctx http.Context) http.Response {
  validator, err := ctx.Request().Validate(map[string]any{
    "email": "required|email",
  })
  if err != nil || validator.Fails() {
    facades.Inertia().FlashErrors(ctx, validator.Errors())
    return facades.Inertia().Redirect(ctx, "/contact")
  }

  ctx.Request().Session().Flash("success", "Saved!")

  return facades.Inertia().Redirect(ctx, "/contact")
}
```

`Flash(ctx, data)` merges a map into `props.flash`, and `Error(ctx, key, value)` adds one error.

### Server-Side Rendering

SSR is off by default and falls back to client-side rendering when the SSR server is unreachable. Enable it in `config/inertia.go` or the environment:

```ini
INERTIA_SSR=true
INERTIA_SSR_URL=http://127.0.0.1:13714/render
INERTIA_SSR_TIMEOUT=5
```

Build and start the SSR server:

```shell
npm run build:ssr
npm run ssr
```

Then run the Go server with `INERTIA_SSR=true`. `ssr_timeout` is the number of seconds before Goravel stops waiting for SSR and renders on the client.

The full API is in [`contracts/inertia.go`](https://github.com/goravel/inertia/blob/master/contracts/inertia.go). For the client side, see the [Inertia.js docs](https://inertiajs.com).

## Limitations

The Vite integration covers building and loading assets. It does not provide prefetching, CSP nonces or Vite macros. There is also no switch that replaces Vite with a stub during tests.

The full API is in [`contracts/vite`](https://github.com/goravel/framework/blob/master/contracts/vite/vite.go).
