# Mail

## Introduction

Goravel sends mail through `facades.Mail()`. The facade builds one message where you send it, with no class to create. A `Mailable` keeps a message and its data in a struct of its own. That suits a message the application sends from several places. Either form can be sent immediately or placed on the queue.

## Configuration

Before sending an email, you need to configure the `config/mail.go` configuration file.

## Send Mail

`Send()` delivers the message in the current request, built from the chain of `To`, `Subject`, `Content` and the other methods:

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

To send raw plain-text body content, set the `Text` field. Goravel sends `Text` as the plain-text email part and does not render it as a template path:

```go
import "github.com/goravel/framework/mail"

err := facades.Mail().To([]string{"example@example.com"}).
  Subject("Subject").
  Content(mail.Content{Text: "Hello Goravel"}).
  Send()
```

## Send Mail By Queue

`Queue()` takes the same chain as `Send()` and hands the message to a queue worker instead of sending it now:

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

You can also customize the queue:

```go
import "github.com/goravel/framework/mail"

err := facades.Mail().To([]string{"example@example.com"}).
  Cc([]string{"example@example.com"}).
  Bcc([]string{"example@example.com"}).
  Attach([]string{"file.png"}).
  Content(mail.Html("<h1>Hello Goravel</h1>")).
  Subject("Subject").
  Headers(map[string]string{"X-Mailer": "Goravel"}).
  Queue(mail.Queue().Connection("redis").Queue("mail"))
```

## Setting Sender

`From()` overrides the global sender for one message. The framework reads `MAIL_FROM_ADDRESS` and `MAIL_FROM_NAME` from the `config/mail.go` configuration file as global senders. You can also customize the sender, but you need to note that the mail address needs to be consistent with the configured SMTP:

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

## Using Mailable

The parameters of the email can be set in a `Mailable` struct. These structs are stored in the `app/mails` directory. You can quickly create a `Mailable` using the `make:mail` Artisan command:

```bash
go run . artisan make:mail OrderShipped
```

The generated `OrderShipped` struct is as follows:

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

Then you can use the `Mailalbe` in the `Send` and `Queue` methods:

```go
err := facades.Mail().Send(mails.NewOrderShipped())
err := facades.Mail().Queue(mails.NewOrderShipped())
```

## Using Template

The mail module now supports using templates directly with the `html/template` engine. This allows you to render email templates with dynamic data.

### Configuration

To enable template support, configure the `config/mail.go` file:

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

### Creating Templates

Create your email templates in the specified views directory. For example:

```html
<!-- resources/views/mail/welcome.html -->
<h1>Welcome {{.Name}}!</h1>
<p>Thank you for joining {{.AppName}}.</p>
```

```text
# resources/views/mail/welcome.txt
Welcome {{.Name}}!
Thank you for joining {{.AppName}}.
```

### Sending Emails with Templates

You can use the `Content` method to specify the template and pass dynamic data. Use `HtmlView` for HTML templates and `TextView` for plain-text templates:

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

### Custom Template Engines

You can also register custom template engines in the configuration:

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

## Testing

Use the Mail fake to record sent and queued mail instead of delivering it:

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

`AssertSent` and `AssertQueued` take a function that receives the recorded `mail.Message`. Use `HasTo`, `HasCc`, `HasBcc` and `HasAttachment` to check recipients and attachments. `AssertNothingSent`, `AssertNothingQueued`, `AssertNothingOutgoing`, `AssertSentCount` and `AssertQueuedCount` cover the rest.

The fake records mail sent through the facade and through [mail notifications](notifications.md#mail-notifications). The message holds the rendered HTML and text, so you can assert on content after the views ran.

A fake records each mail instead of delivering it, and `t.Cleanup(fake.Reset)` restores the real mailer when the test ends.
