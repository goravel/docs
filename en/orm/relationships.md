# Relationships

## Introduction

It's common for database tables to be interconnected. For instance, a blog post may have many comments, or an order may be linked to the user who placed it. `Orm` simplifies managing and dealing with such relationships, and it can handle various common relationships:

- [One To One](#one-to-one)
- [One To Many](#one-to-many)
- [Many To Many](#many-to-many-relationships)
- [Polymorphic](#polymorphic)

## Defining Relationships

### One To One

A one-to-one relationship is a very basic type of database relationship. For example, a `User` model might be associated with one `Phone` model.

```go
type User struct {
  orm.Model
  Name  string
  Phone   *Phone
}

type Phone struct {
  orm.Model
  UserID   uint
  Name   string
}
```

When using `Orm`, it automatically assigns the foreign key to the relationship based on the parent model name. For instance, the `Phone` model is assumed to have a `UserID` foreign key by default. However, if you wish to change this convention, you can add a `foreignKey` tag to the `Phone` field in `User` model. (This also applies to other relationships.)

```go
type User struct {
  orm.Model
  Name  string
  Phone   *Phone `gorm:"foreignKey:UserName"`
}

type Phone struct {
  orm.Model
  UserName string
  Name   string
}
```

Additionally, when using `Orm`, it is assumed that the foreign key should match the primary key column of the parent. This means that `Orm` will search for the user's `ID` column value in the `UserId` column of the `Phone` record. If you wish to use a primary key value other than `ID`, you can add a "Tag" reference to the `Phone` field in `User` model. To do this, simply pass a third argument to the `hasOne` method. (Other relationship setups are similar.)

```go
type User struct {
  orm.Model
  Name  string
  Phone   *Phone `gorm:"foreignKey:UserName;references:name"`
}

type Phone struct {
  orm.Model
  UserName string
  Name   string
}
```

#### Defining The Inverse Of The Relationship

We can access the `Phone` model from our `User` model. Now, we need to establish a relationship on `Phone` model that allows us to access the phone's owner. To do this, we can define a `User` field in `Phone` model.

```go
type User struct {
  orm.Model
  Name  string
}

type Phone struct {
  orm.Model
  UserID   uint
  Name   string
  User   *User
}
```

### One To Many

A one-to-many relationship is used to define relationships where a single model is the parent to one or more child models. For example, a blog post may have an infinite number of comments. Like all other `Orm` relationships, one-to-many relationships are defined by defining a field on your `Orm` model:

```go
type Post struct {
  orm.Model
  Name   string
  Comments []*Comment
}

type Comment struct {
  orm.Model
  PostID   uint
  Name   string
}
```

Remember, `Orm` will automatically determine the proper foreign key column for the `Comment` model. By convention, Orm will take the "hump case" name of the parent model and suffix it with `ID`. So, in this example, Orm will assume the foreign key column on the `Comment` model is `PostID`.

### One To Many (Inverse) / Belongs To

Now that we can access all of a post's comments, let's define a relationship to allow a comment to access its parent post. To define the inverse of a `One To Many` relationship, define a relationship method on the child model which calls the `belongsTo` method:

```go
type Post struct {
  orm.Model
  Name   string
  Comments []*Comment
}

type Comment struct {
  orm.Model
  PostID   uint
  Name   string
  Post   *Post
}
```

## Many To Many Relationships

Many-to-many relations are slightly more complicated than `One To One` and `One To Many` relationships. An example of a many-to-many relationship is a user that has many roles and those roles are also shared by other users in the application. For example, a user may be assigned the role of "Author" and "Editor"; however, those roles may also be assigned to other users as well. So, a user has many roles and a role has many users.

### Table Structure

To define this relationship, three database tables are needed: `users`, `roles`, and `role_user`. The `role_user` table naming can be customized and it contains `user_id` and `role_id` columns. This table is used as an intermediate table linking users and roles.

Remember, since a role can belong to many users, we cannot simply place a `user_id` column on the `roles` table. This would mean that a role could only belong to a single user. In order to provide support for roles being assigned to multiple users, the `role_user` table is needed. We can summarize the relationship's table structure like so:

```text
users
  id - integer
  name - string

roles
  id - integer
  name - string

role_user
  user_id - integer
  role_id - integer
```

### Model Structure

We can define a `Roles` field on `User` model:

```go
type User struct {
  orm.Model
  Name  string
  Roles   []*Role `gorm:"many2many:role_user"`
}

type Role struct {
  orm.Model
  Name   string
}
```

### Defining The Inverse Of The Relationship

To define the inverse of the relationship, just define a `Users` field in `Role` model and append a Tag.

```go
type User struct {
  orm.Model
  Name  string
  Roles   []*Role `gorm:"many2many:role_user"`
}

type Role struct {
  orm.Model
  Name   string
  Users  []*User `gorm:"many2many:role_user"`
}
```

### Custom intermediate table

In general, the intermediate table foreign key is named by the "snake case" of the parent model name, you can override them by `joinForeignKey`, `joinReferences`:

```go
type User struct {
  orm.Model
  Name  string
  Roles   []*Role `gorm:"many2many:role_user;joinForeignKey:UserName;joinReferences:RoleName"`
}

type Role struct {
  orm.Model
  Name   string
}
```

Table structure:

```text
users
  id - integer
  name - string

roles
  id - integer
  name - string

role_user
  user_name - integer
  role_name - integer
```

## Polymorphic

A polymorphic relationship allows the child model to belong to more than one type of model using a single association. For example, imagine you are building an application that allows users to share blog posts and videos. In such an application, a `Comment` model might belong to both the `Post` and `Video` models.

### Table structure

A polymorphic relation is similar to a normal relation; however, the child model can belong to more than one type of model using a single association. For example, a blog `Post` and a `User` may share a polymorphic relation to an `Image` model. Using a polymorphic relation allows you to have a single table of unique images that may be associated with posts and users. First, let's examine the table structure:

```text
posts
  id - integer
  name - string

videos
  id - integer
  name - string

images
  id - integer
  url - string
  imageable_id - integer
  imageable_type - string

comments
  id - integer
  body - text
  commentable_id - integer
  commentable_type - string
```

Note the `imageable_id` and `imageable_type` columns on the `images` table. The `imageable_id` column will contain the ID value of the post or user, while the `imageable_type` column will contain the class name of the parent model. The `imageable_type` column is used by Orm to determine which "type" of parent model to return when accessing the `imageable` relation. The `comments` table is similar.

### Model Structure

Next, let's examine the model definitions needed to build this relationship:

```go
type Post struct {
  orm.Model
  Name     string
  Image    *Image `gorm:"polymorphic:Imageable"`
  Comments []*Comment `gorm:"polymorphic:Commentable"`
}

type Video struct {
  orm.Model
  Name     string
  Image    *Image `gorm:"polymorphic:Imageable"`
  Comments []*Comment `gorm:"polymorphic:Commentable"`
}

type Image struct {
  orm.Model
  Name          string
  ImageableID   uint
  ImageableType string
}

type Comment struct {
  orm.Model
  Name            string
  CommentableID   uint
  CommentableType string
}
```

You can change the polymorphic value by `polymorphicValue` Tag, such as:

```go
type Post struct {
  orm.Model
  Name  string
  Image   *Image `gorm:"polymorphic:Imageable;polymorphicValue:master"`
}
```

## Querying Associations

For example, imagine a blog application in which a `User` model has many associated `Post` models:

```go
type User struct {
  orm.Model
  Name   string
  Posts  []*Post
}

type Post struct {
  orm.Model
  UserID   uint
  Name     string
}
```

### Create or Update Associations

You can use the `Select`, `Omit` methods to to control the create and update of associations. These two method cannot be used at the same time and the associated control functions are only applicable to `Create`, `Update`, `Save`:

```go
user := models.User{Name: "user", Posts: []*models.Post{{Name: "post"}}}

// Create all child associations while creating User
facades.Orm().Query().Select(orm.Associations).Create(&user)

// Only create Post while creating User. Note: If you don't use `orm.Associations`, but customize specific child associations separately, all fields in the parent model should also be listed at this time.
facades.Orm().Query().Select("Name", "Posts").Create(&user)

// When creating a User, ignore the Post, but create all other child associations
facades.Orm().Query().Omit("Posts").Create(&user)

// When creating User, ignore Name field, but create all child associations
facades.Orm().Query().Omit("Name").Create(&user)

// When creating User, ignore Name field and all child associations
facades.Orm().Query().Omit("Name", orm.Associations).Create(&user)
```

### Find Associations

```go
// Find all matching related records
var posts []models.Post
facades.Orm().Query().Model(&user).Association("Posts").Find(&posts)

// Find associations with conditions
facades.Orm().Query().Model(&user).Where("name = ?", "goravel").Order("id desc").Association("Posts").Find(&posts)
```

### Append Associations

Append new associations for `Many To Many`, `One To Many`, replace current association for `One To One`, `One To One(revers)`:

```go
facades.Orm().Query().Model(&user).Association("Posts").Append([]*models.Post{Post1, Post2})

facades.Orm().Query().Model(&user).Association("Posts").Append(&models.Post{Name: "goravel"})
```

### Replace Associations

Replace current associations with new ones:

```go
facades.Orm().Query().Model(&user).Association("Posts").Replace([]*models.Post{Post1, Post2})

facades.Orm().Query().Model(&user).Association("Posts").Replace(models.Post{Name: "goravel"}, Post2)
```

### Delete Associations

Remove the relationship between source & arguments if exists, only delete the reference, won’t delete those objects from DB, the foreign key must be NULL:

```go
facades.Orm().Query().Model(&user).Association("Posts").Delete([]*models.Post{Post1, Post2})

facades.Orm().Query().Model(&user).Association("Posts").Delete(Post1, Post2)
```

### Clear Associations

Remove all reference between source & association, won’t delete those associations:

```go
facades.Orm().Query().Model(&user).Association("Posts").Clear()
```

### Count Associations

Return the count of current associations:

```go
facades.Orm().Query().Model(&user).Association("Posts").Count()

// Count with conditions
facades.Orm().Query().Model(&user).Where("name = ?", "goravel").Association("Posts").Count()
```

### Batch Data

```go
// Find all roles for all users
facades.Orm().Query().Model(&users).Association("Posts").Find(&posts)

// Delete User A from all user's Posts
facades.Orm().Query().Model(&users).Association("Posts").Delete(&userA)

// Get distinct count of all users' Posts
facades.Orm().Query().Model(&users).Association("Posts").Count()

// For `Append`, `Replace` with batch data, the length of the arguments needs to be equal to the data's length or else it will return an error
var users = []models.User{user1, user2, user3}

// We have 3 users, Append userA to user1's team, append userB to user2's team, append userA, userB and userC to user3's team
facades.Orm().Query().Model(&users).Association("Team").Append(&userA, &userB, &[]models.User{userA, userB, userC})

// Reset user1's team to userA，reset user2's team to userB, reset user3's team to userA, userB and userC
facades.Orm().Query().Model(&users).Association("Team").Replace(&userA, &userB, &[]models.User{userA, userB, userC})
```

## Querying Relationship Existence

These methods filter a list by the related records each row owns: keep the rows that have a match, or the rows that have none.

The examples in this section use a `User` model that has many `Post` models, and a `Post` model that has many `Comment` models:

```go
package models

import "github.com/goravel/framework/database/orm"

type User struct {
	orm.Model
	Name  string
	Posts []*Post
}

type Post struct {
	orm.Model
	UserID    uint
	Title     string
	Published bool
	Comments  []*Comment
}

type Comment struct {
	orm.Model
	PostID uint
	Body   string
}
```

### Filtering By Related Records

You may use the `Has` method to retrieve the models that have at least one related record. The relation is the name of the field, as in `With`. It suits a list that must only show rows with a match, such as users who have posted or posts that have comments:

```go
// app/http/controllers/user_controller.go
package controllers

import (
	"github.com/goravel/framework/contracts/http"

	"goravel/app/facades"
	"goravel/app/models"
)

func (r *UserController) Index(ctx http.Context) http.Response {
	var users []models.User
	// SELECT * FROM `users` WHERE EXISTS (SELECT 1 FROM `posts` WHERE `posts`.`user_id` = `users`.`id`)
	if err := facades.Orm().Query().Model(&models.User{}).Has("Posts").Find(&users); err != nil {
		return ctx.Response().Status(http.StatusInternalServerError).String(err.Error())
	}

	return ctx.Response().Success().Json(users)
}
```

Pass an operator and a count to compare the number of related records. The operators are `=`, `!=`, `<>`, `<`, `<=`, `>` and `>=`:

```go
// Users with three or more posts.
err := facades.Orm().Query().Model(&models.User{}).Has("Posts", ">=", 3).Find(&users)
// SELECT * FROM `users` WHERE (SELECT COUNT(*) FROM `posts` WHERE `posts`.`user_id` = `users`.`id`) >= 3
```

A nested relation is written with a dot. This query retrieves the users that have at least one post with at least one comment:

```go
err := facades.Orm().Query().Model(&models.User{}).Has("Posts.Comments").Find(&users)
// SELECT * FROM `users` WHERE EXISTS (SELECT 1 FROM `posts` WHERE EXISTS (SELECT 1 FROM `comments` WHERE `comments`.`post_id` = `posts`.`id`) AND `posts`.`user_id` = `users`.`id`)
```

The query builds an `EXISTS` subquery from the relationship, or a `COUNT(*)` subquery when you pass an operator and a count, so it works for has one, has many, belongs to, many to many and polymorphic relationships without extra configuration.

### Adding Conditions To The Related Records

You may use the `WhereHas` method to add conditions to the related records. The callback receives an `orm.Query` from `github.com/goravel/framework/contracts/database/orm`, a query on the related model:

```go
import "github.com/goravel/framework/contracts/database/orm"

// Users with at least one published post.
err := facades.Orm().Query().Model(&models.User{}).WhereHas("Posts", func(query orm.Query) orm.Query {
	return query.Where("published", true)
}).Find(&users)
// SELECT * FROM `users` WHERE EXISTS (SELECT 1 FROM `posts` WHERE `published` = true AND `posts`.`user_id` = `users`.`id`)
```

`WhereHas` takes the same operator and count as `Has`, after the callback:

```go
// Users with two or more published posts.
err := facades.Orm().Query().Model(&models.User{}).WhereHas("Posts", func(query orm.Query) orm.Query {
	return query.Where("published", true)
}, ">=", 2).Find(&users)
// SELECT * FROM `users` WHERE (SELECT COUNT(*) FROM `posts` WHERE `published` = true AND `posts`.`user_id` = `users`.`id`) >= 2
```

The global scopes of the related model and its soft deletes apply to the related records.

### Querying Relationship Absence

You may use the `DoesntHave` and `WhereDoesntHave` methods to retrieve the models without related records. This is the other half of the same list, such as users who never posted:

```go
// Users without posts.
err := facades.Orm().Query().Model(&models.User{}).DoesntHave("Posts").Find(&users)
// SELECT * FROM `users` WHERE NOT EXISTS (SELECT 1 FROM `posts` WHERE `posts`.`user_id` = `users`.`id`)

// Users without published posts.
err = facades.Orm().Query().Model(&models.User{}).WhereDoesntHave("Posts", func(query orm.Query) orm.Query {
	return query.Where("published", true)
}).Find(&users)
// SELECT * FROM `users` WHERE NOT EXISTS (SELECT 1 FROM `posts` WHERE `published` = true AND `posts`.`user_id` = `users`.`id`)
```

As in Laravel, `DoesntHave("Posts.Comments")` retrieves the users that don't have a post with comments:

```go
err := facades.Orm().Query().Model(&models.User{}).DoesntHave("Posts.Comments").Find(&users)
// SELECT * FROM `users` WHERE NOT EXISTS (SELECT 1 FROM `posts` WHERE EXISTS (SELECT 1 FROM `comments` WHERE `comments`.`post_id` = `posts`.`id`) AND `posts`.`user_id` = `users`.`id`)
```

### Combining The Conditions With Or

`OrHas`, `OrWhereHas`, `OrDoesntHave` and `OrWhereDoesntHave` join the condition with `OR`, like `OrWhere`. Use them when a row belongs in the filtered list for more than one reason:

```go
// Users named Goravel, or with at least one post.
err := facades.Orm().Query().Model(&models.User{}).Where("name", "Goravel").OrHas("Posts").Find(&users)
// SELECT * FROM `users` WHERE `name` = 'Goravel' OR EXISTS (SELECT 1 FROM `posts` WHERE `posts`.`user_id` = `users`.`id`)
```

::: warning The query needs a model
The relation is resolved on the model of the query, set with `Model` or by the destination passed to `Find`, `First` or a similar method. Without one, or when the related model uses another database connection, the query returns an error.
:::

## Counting Related Records

`WithCount` selects the number of related records next to the model's own columns, so a list page does not need one query per row. The model needs a field for each count column:

```go
type User struct {
  orm.Model
  Name  string
  Posts []*Post

  PostsCount     int64 `gorm:"->"`
  PublishedCount int64 `gorm:"->"`
}
```

The column is the relationship in snake case plus `_count`, so `Posts` becomes `posts_count`:

```go
var users []models.User
err := facades.Orm().Query().Model(&models.User{}).WithCount("Posts").Find(&users)
// SELECT `users`.*, (SELECT COUNT(*) FROM `posts` WHERE `posts`.`user_id` = `users`.`id`) AS `posts_count` FROM `users`

users[0].PostsCount // 3
```

Use `as` to name the column, and a callback to limit the counted rows:

```go
err := facades.Orm().Query().Model(&models.User{}).
  WithCount("Posts as published_count", func(query orm.Query) orm.Query {
    return query.Where("published", true)
  }).
  Find(&users)
// SELECT `users`.*, (SELECT COUNT(*) FROM `posts` WHERE `published` = true AND `posts`.`user_id` = `users`.`id`) AS `published_count` FROM `users`
```

- The relationship is the Go field name, as in `With`.
- Call `WithCount` again for another relation or another filtered count.
- The query needs a model, like `Has`.
- A struct destination needs a field for every count column; otherwise the query returns an error. The `gorm:"->"` tag makes GORM read the column without writing it.
- `WithCount` works for has one, has many, belongs to, many to many and polymorphic relations.

## Eager Loading

Eager loading conveniences for querying multiple models, and alleviates the "N + 1" query problem. To illustrate the N + 1 query problem, consider a `Book` model that "belongs to" an `Author` model:

```go
type Author struct {
  orm.Model
  Name  string
}

type Book struct {
  orm.Model
  AuthorID   uint
  Name       string
  Author     *Author
}
```

Now, let's retrieve all books and their authors:

```go
var books []models.Book
facades.Orm().Query().Find(&books)

for _, book := range books {
  var author models.Author
  facades.Orm().Query().Find(&author, book.AuthorID)
}
```

To retrieve all the books in the database table along with their authors, the loop code executes a query for each book. This means that for a collection of 25 books, the loop would run 26 queries - one for the collection of books and 25 more to get the author of each book.

However, we can simplify this process using eager loading. By using the `With` method, we can specify which relationships need to be eagerly loaded and reduce the number of queries to just two.

```go
var books []models.Book
facades.Orm().Query().With("Author").Find(&books)

for _, book := range books {
  fmt.Println(book.Author)
}
```

For this operation, only two queries will be executed - one query to retrieve all books and one query to retrieve authors for all of the books:

```sql
select * from `books`;

select * from `authors` where `id` in (1, 2, 3, 4, 5, ...);
```

### Eager Loading Multiple Relationships

Sometimes you may need to eager load several different relationships. To do so, just call the `With` method multiple times:

```go
var book models.Book
facades.Orm().Query().With("Author").With("Publisher").Find(&book)
```

### Nested Eager Loading

To eager load a relationship's relationships, you may use "dot" syntax. For example, let's eager load all of the book's authors and all of the author's personal contacts:

```go
var book models.Book
facades.Orm().Query().With("Author.Contacts").Find(&book)
```

### Constraining Eager Loads

Sometimes you may wish to eager load a relationship but also specify additional query conditions for the eager loading query. You can accomplish this as below:

```go
import "github.com/goravel/framework/contracts/database/orm"

var book models.Book
facades.Orm().Query().With("Author", "name = ?", "author").Find(&book)

facades.Orm().Query().With("Author", func(query orm.Query) orm.Query {
  return query.Where("name = ?", "author")
}).Find(&book)
```

In this example, Orm will only eager load posts where the post's `name` column equals the word `author`.

### Lazy Eager Loading

Sometimes you may need to eager load a relationship after the parent model has already been retrieved. For example, this may be useful if you need to dynamically decide whether to load related models:

```go
var books []models.Book
facades.Orm().Query().Find(&books)

for _, book := range books {
  if someCondition {
    err := facades.Orm().Query().Load(&book, "Author")
  }
}
```

If you need to set additional query constraints on the eager loading query, you can use the code below:

```go
import "github.com/goravel/framework/contracts/database/orm"

var book models.Book
facades.Orm().Query().Load(&book, "Author", "name = ?", "author").Find(&book)

facades.Orm().Query().Load(&book, "Author", func(query orm.Query) orm.Query {
  return query.Where("name = ?", "author")
}).Find(&book)
```

To load a relationship only when it has not already been loaded, use the `LoadMissing` method:

```go
facades.Orm().Query().LoadMissing(&book, "Author")
```
