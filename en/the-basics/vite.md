# Vite

[[toc]]

## Introduction

[Vite](https://vite.dev) bundles your CSS and JavaScript for development and production. Goravel ships a Vite integration: a template function set for your views and a plugin that builds the assets where Goravel reads them.

While the Vite dev server runs, the view functions point every tag at it and you get hot module replacement. After a production build, the same functions resolve the built files through Vite's manifest.

## Installation

Install the Vite service provider and facade:

```shell
./artisan package:install Vite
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

`{{ vite }}` renders the stylesheet, module preload and module script tags for every entry. A file passed to it must be an entry: a source file Vite can build, not a file inside `public`.

Load the URL of a single built asset with `{{ viteAsset }}`:

```html
<img src="{{ viteAsset "resources/images/logo.svg" }}" alt="Goravel" />
```

When the page uses React with `@vitejs/plugin-react`, add the refresh preamble once in the document head:

```html
{{ viteReactRefresh }}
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

An Inertia app has its own entry point and root template; see [Inertia](inertia.md).

`inputs` and `assets` are for files no view calls `{{ vite }}` or `{{ viteAsset }}` with. The plugin merges them with the entries it finds in your views.

The `vite:inputs` command prints the merged result as JSON, which is what the plugin reads:

```shell
./artisan vite:inputs
```

For a build that cannot run the application, save the command output and pass it to the plugin's `discovered` option. The command also shows what the plugin will build.

## Aliases

An entry or asset may use an alias. The plugin hands the framework every `resolve.alias` that points inside the project:

```html
{{ vite "@/app.js" }}                  <!-- resources/js/app.js -->
{{ viteAsset "@/../images/logo.svg" }} <!-- resources/images/logo.svg -->
```

A module gets an alias named after it, `@blog`, and may declare more. See [Modules](../architecture-concepts/modules.md) for the module alias rules.

## Inlining Assets

`facades.Vite().Content()` returns the content of a built asset, for inlining it into the page:

```go
svg, err := facades.Vite().Content("resources/images/logo.svg")
```

Content is always read from the build. It does not come from the dev server.

## Asset Versioning

`ManifestHash()` returns a hash of the build manifest, or an empty string while the dev server runs or the manifest cannot be read. Use it to bust caches after a new build:

```go
version := facades.Vite().ManifestHash()
```

The value changes when the manifest changes, so a page that embeds it can be cached safely.

## Asset URLs

If your assets are served from a CDN, set `app.asset_url` in `config/app.go`:

```go
"asset_url": config.Env("ASSET_URL", ""),
```

The Vite functions prefix every built URL with it. Leave it empty to serve assets from the application host.

## Limitations

This release covers building and loading assets. It does not provide server-side rendering, prefetching, CSP nonces or Vite macros. There is also no switch that replaces Vite with a stub during tests.

The full API is in [`contracts/vite`](https://github.com/goravel/framework/blob/master/contracts/vite/vite.go).
