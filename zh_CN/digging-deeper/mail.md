# 发送邮件

## 简介

Goravel 通过 `facades.Mail()` 发送邮件。facade 直接在发送处构建一封邮件，不需要新建类。`Mailable` 把消息和它的数据放在一个独立的结构体中。应用在多处发送同一封邮件时，用 `Mailable` 更合适。两种形式都可以立即发送，也可以放入队列。

## 配置

在发送邮件前，需要先对 `config/mail.go` 配置文件进行配置。

## 发送邮件

`Send()` 在当前请求中投递邮件，内容由 `To`、`Subject`、`Content` 等方法链构建：

```go
import "github.com/goravel/framework/mail"

err := facades.Mail().To([]string{"example@example.com"}).
  Cc([]string{"example@example.com"}).
  Bcc([]string{"example@example.com"}).
  Attach([]string{"file.png"}).
  Content(mail.Html("<h1>Hello Goravel</h1>")).
  Headers(map[string]string{"X-Mailer": "Goravel"}).
  Subject("Subject").
  Send()
```

要发送纯文本正文内容，只需设置 `Text` 字段。Goravel 会将 `Text` 作为纯文本邮件部分发送，不会将其渲染为模板路径：

```go
import "github.com/goravel/framework/mail"

err := facades.Mail().To([]string{"example@example.com"}).
  Subject("Subject").
  Content(mail.Content{Text: "Hello Goravel"}).
  Send()
```

## 以队列发送邮件

`Queue()` 接受与 `Send()` 相同的链式调用，但把邮件交给队列工作器而不是现在发送：

```go
import "github.com/goravel/framework/mail"

err := facades.Mail().To([]string{"example@example.com"}).
  Cc([]string{"example@example.com"}).
  Bcc([]string{"example@example.com"}).
  Attach([]string{"file.png"}).
  Content(mail.Html("<h1>Hello Goravel</h1>")).
  Headers(map[string]string{"X-Mailer": "Goravel"}).
  Subject("Subject").
  Queue()
```

也可以自定义队列

```go
import "github.com/goravel/framework/mail"

err := facades.Mail().To([]string{"example@example.com"}).
  Cc([]string{"example@example.com"}).
  Bcc([]string{"example@example.com"}).
  Attach([]string{"file.png"}).
  Content(mail.Html("<h1>Hello Goravel</h1>")).
  Headers(map[string]string{"X-Mailer": "Goravel"}).
  Subject("Subject").
  Queue(mail.Queue().Connection("redis").Queue("mail"))
```

## 设置发件人

`From()` 为单封邮件覆盖全局发件人。框架默认使用 `config/mail.go` 配置文件中的 `MAIL_FROM_ADDRESS` 与 `MAIL_FROM_NAME` 作为全局发件人。 你也可以自定义发件人，但需要注意发送邮箱需要与配置的 SMTP 保持一致：

```go
import "github.com/goravel/framework/mail"

err := facades.Mail().To([]string{"example@example.com"}).
  From(mail.Address(testFromAddress, testFromName)).
  Cc([]string{"example@example.com"}).
  Bcc([]string{"example@example.com"}).
  Attach([]string{"file.png"}).
  Content(mail.Html("<h1>Hello Goravel</h1>")).
  Headers(map[string]string{"X-Mailer": "Goravel"}).
  Subject("Subject").
  Queue(mail.Queue().Connection("redis").Queue("mail"))
```

## 使用 Mailable

邮件的所有参数都可以在一个 `Mailable` struct 中设置。 这些 struct 存储在 `app/mails` 目录中。 可以通过 `make:mail` Artisan 命令快速创建一个 `Mailable`：

```bash
go run . artisan make:mail OrderShipped
```

生成的 `OrderShipped` struct 如下：

```go
import "github.com/goravel/framework/contracts/mail"

type OrderShipped struct {
}

func NewOrderShipped() *OrderShipped {
	return &OrderShipped{}
}

func (m *OrderShipped) Headers() map[string]string {
	return map[string]string{
		"X-Mailer": "goravel",
	}
}

func (m *OrderShipped) Attachments() []string {
	return []string{"../logo.png"}
}

func (m *OrderShipped) Content() *mail.Content {
	return &mail.Content{
		Html: "<h1>Hello Goravel</h1>",
		Text: "Hello Goravel",
	}
}

func (m *OrderShipped) Envelope() *mail.Envelope {
	return &mail.Envelope{
		Bcc:     []string{"bcc@goravel.dev"},
		Cc:      []string{"cc@goravel.dev"},
		From:    mail.From{Address: "from@goravel.dev", Name: "from"},
		Subject: "Goravel",
		To:      []string{"to@goravel.dev"},
	}
}

func (m *OrderShipped) Queue() *mail.Queue {
  return &mail.Queue{
    Connection: "redis",
    Queue:      "mail",
  }
}
```

然后可以就可以在 `Send` 与 `Queue` 方法中使用该 `Mailalbe`：

```go
err := facades.Mail().Send(mails.NewOrderShipped())
err := facades.Mail().Queue(mails.NewOrderShipped())
```

## 使用模板

邮件模块现在支持直接使用 `html/template` 引擎的模板。 这允许你使用动态数据渲染电子邮件模板。

### 配置

要启用模板支持，请配置 `config/mail.go` 文件：

```go
"template": map[string]any{
    "default": config.Env("MAIL_TEMPLATE_ENGINE", "html"),
    "engines": map[string]any{
        "html": map[string]any{
            "driver": "html",
            "path":   config.Env("MAIL_VIEWS_PATH", "resources/views/mail"),
        },
    },
}
```

### 创建模板

在指定的视图目录中创建你的电子邮件模板。 例如：

```html
<!-- resources/views/mail/welcome.html -->
<h1>欢迎 {{.Name}}！</h1>
<p>感谢您加入 {{.AppName}}。</p>
```

```text
# resources/views/mail/welcome.txt
Welcome {{.Name}}!
Thank you for joining {{.AppName}}.
```

### 使用模板发送电子邮件

你可以使用 `Content` 方法来指定模板并传递动态数据。使用 `HtmlView` 指定 HTML 模板，使用 `TextView` 指定纯文本模板：

```go
facades.Mail().
    To([]string{"user@example.com"}).
    Subject("Welcome").
    Content(mail.Content{
        HtmlView: "welcome.html",
        TextView: "welcome.txt",
        With: map[string]any{
            "Name": "John",
            "AppName": "Goravel",
        },
    }).
    Send()
```

### 自定义模板引擎

你也可以在配置中注册自定义模板引擎：

```go
"template": map[string]any{
    "default": "blade",
    "engines": map[string]any{
        "blade": map[string]any{
            "driver": "custom",
            "via": func() (mail.Template, error) {
                return NewBladeTemplateEngine(), nil
            },
        },
    },
}
```

## 测试

使用邮件伪对象记录已发送和已排队的邮件，而不是真正投递：

```go
func (s *ExampleTestSuite) TestInvoicePaidSendsMail() {
  fake := facades.Mail().Fake()
  s.T().Cleanup(fake.Reset)

  s.Http(s.T()).Post("/invoices/1/pay", nil).AssertOk()

  s.True(fake.AssertSent(func(m mail.Message) bool {
    return m.HasTo("ana@example.com") && m.Subject == "Invoice paid"
  }))
  s.True(fake.AssertSentCount(1))
  s.True(fake.AssertNothingQueued())
}
```

`AssertSent` 和 `AssertQueued` 接收一个函数，参数是记录下来的 `mail.Message`。使用 `HasTo`、`HasCc`、`HasBcc` 和 `HasAttachment` 检查收件人和附件。`AssertNothingSent`、`AssertNothingQueued`、`AssertNothingOutgoing`、`AssertSentCount` 和 `AssertQueuedCount` 覆盖其余情况。

伪对象会记录通过 facade 和[邮件通知](notifications.md#邮件通知)发送的邮件。消息保存渲染后的 HTML 和文本，因此可以在视图执行后对内容断言。

伪对象记录每次调用而不真正发送，`t.Cleanup(fake.Reset)` 在测试结束时恢复真实邮件器。

