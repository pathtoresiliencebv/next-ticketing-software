# bknd schema

Create these entities in bknd Admin before running the template.

## Auth

Enable the password auth strategy. The app expects authenticated users to have:

- `id`
- `email`
- `role`

The app also keeps profile data in a `users` entity.

## Entities

### users

- `id`: text, primary or unique
- `created_at`: datetime, default now
- `email`: text, unique
- `role`: text, default `customer`
- `ipInfo`: json
- `idString`: text, unique
- `name`: text
- `avatarColor`: text

### tickets

- `id`: number or text, primary
- `created_at`: datetime, default now
- `updated_at`: datetime, default now
- `title`: text, default `New conversation`
- `userId`: text
- `resolved`: boolean, default false

### ticketMessages

- `id`: number or text, primary
- `created_at`: datetime, default now
- `message`: text
- `type`: text, default `text`
- `userId`: text
- `read`: boolean, default false
- `userType`: text
- `ticketId`: number or text
- `filePath`: text

### teams

- `id`: number, primary
- `created_at`: datetime, default now
- `userId`: text, unique
- `role`: text
- `wid`: text

### projectInfo

- `id`: number, primary
- `created_at`: datetime, default now
- `name`: text
- `url`: text, unique
- `handle`: text, unique
- `ownerId`: text, unique
- `logo`: text
- `wid`: text, unique
