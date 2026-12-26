# API Reference

The Orbitask REST API lets you read and change projects, tasks and comments from your own code. The API is available on the Team plan and above.

## Base URL and authentication

All requests go to `https://api.orbitask.example/v2`.

Authenticate with a personal access token. Create a token in **Profile → Developer → Access tokens**. Send it in the `Authorization` header:

`Authorization: Bearer <token>`

Tokens have the same permissions as the user who created them. Tokens do not expire by default, but you can set an expiry date. Revoke a token at any time from the same page.

## Rate limits

The API allows 100 requests per minute per token on the Team plan and 300 requests per minute per token on the Business and Enterprise plans.

When you go over the limit, the API returns HTTP status `429 Too Many Requests` with a `Retry-After` header. The header tells you how many seconds to wait before you try again.

## Pagination

List endpoints return up to 50 items per page. Use the `cursor` value from the response to get the next page. The maximum page size is 200, set with the `limit` parameter.

## Main endpoints

- `GET /projects` lists projects you can access.
- `POST /projects/{id}/tasks` creates a task. Required field: `title`. Optional fields: `assignee_id`, `due_date`, `priority`.
- `PATCH /tasks/{id}` updates a task.
- `GET /tasks/{id}/comments` lists comments on a task.

## Webhooks

Webhooks send an HTTP POST to your URL when something changes, for example when a task is created or completed. Set them up in **Settings → Integrations → Webhooks**.

Each webhook request has an `X-Orbitask-Signature` header. It is an HMAC-SHA256 signature of the raw request body, made with your webhook secret. Always check the signature before you trust the request.

If your endpoint does not return a 2xx status, we retry the delivery up to 5 times over 24 hours with increasing delays. After 5 failed attempts the webhook is disabled and the workspace admins get an email.

## Errors

Errors return a JSON body with `code` and `message` fields. Common codes are `invalid_request` (400), `unauthorized` (401), `forbidden` (403), `not_found` (404) and `rate_limited` (429).
