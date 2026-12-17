# Social sign-in (Google, Apple, Facebook, LinkedIn, X, Zoho)

Each provider is optional and independent. A button appears on the sign-in screen **only when that
provider's client id and secret are configured on the server** — there are no dead buttons.

The flow is standard OAuth 2.0 authorisation code with **PKCE (S256)**. The server keeps the PKCE
verifier for ten minutes in memory, signs the `state` value, exchanges the code, reads the profile, then
finds or creates the account by **verified email** and returns the usual session token in the URL
fragment (`#oauth=…`), which the app reads and immediately strips.

Redirect URI for every provider (replace the domain):

```
https://your-domain.example/api/auth/oauth/<provider>/callback
```
`<provider>` is one of `google`, `apple`, `facebook`, `linkedin`, `twitter`, `zoho`.

## Configuration

`server/config.json` (or the matching environment variables):

```json
{
  "publicUrl": "https://trips.example.com",
  "oauth": {
    "google":   { "clientId": "…apps.googleusercontent.com", "clientSecret": "…" },
    "apple":    { "clientId": "com.example.tib.web", "teamId": "ABCDE12345", "keyId": "XYZ1234567", "privateKey": "-----BEGIN PRIVATE KEY-----\n…\n-----END PRIVATE KEY-----" },
    "facebook": { "clientId": "…", "clientSecret": "…" },
    "linkedin": { "clientId": "…", "clientSecret": "…" },
    "twitter":  { "clientId": "…", "clientSecret": "…" },
    "zoho":     { "clientId": "…", "clientSecret": "…" }
  }
}
```

`publicUrl` must be the public HTTPS address: it is used to build the redirect URI.

## Where to create each app

| Provider | Console | Notes |
|---|---|---|
| **Google** | <https://console.cloud.google.com/apis/credentials> | Create an *OAuth client ID → Web application*. Add the redirect URI. Scopes used: `openid email profile`. |
| **Apple** | <https://developer.apple.com/account> | Needs a paid developer account: a **Services ID** (clientId), **Team ID**, **Key ID** and the `.p8` private key. Add the return URL and verify the domain. Apple posts the result back, which the server handles. |
| **Facebook** | <https://developers.facebook.com/apps> | Add *Facebook Login → Web*, set the valid OAuth redirect URI. `email` requires the app to be live (or the tester added as a role). |
| **LinkedIn** | <https://www.linkedin.com/developers/apps> | Enable **Sign In with LinkedIn using OpenID Connect**, add the redirect URL. Scopes: `openid profile email`. |
| **X (Twitter)** | <https://developer.twitter.com/en/portal/apps> | OAuth 2.0 client, type *Confidential*. X **never returns an email**, so the account is created with a placeholder (`twitter_<id>@users.local`) — the person can set a real address in Settings. |
| **Zoho** | <https://api-console.zoho.in> | *Server-based application*; redirect URI as above. Scope: `AaaServer.profile.Read`. Use `accounts.zoho.com` endpoints for non-India data centres. |

## Behaviour

- **Account linking:** if an account with the same verified email already exists, the provider is linked
  to it and the person is signed in — no duplicate account, and their existing trips are there.
- **New accounts** are created as members (or administrator if they are first, or match `ADMIN_EMAIL`),
  on the Free plan, with no password. They can set one later.
- **Disabled accounts** are refused with a clear message.
- **Unverified email** from the provider is refused.
- **Errors** come back as `#oauth_error=<message>` and are shown on the sign-in screen.
- **Security:** PKCE, signed single-use `state`, ten-minute expiry, no token in the query string, and
  the token is read from the fragment and removed from the address bar immediately.

## Testing without real credentials

`docs/` ships no secrets. The plumbing can be exercised against any OAuth2 test provider by pointing
`authUrl`, `tokenUrl` and `userUrl` at it in the config — that is exactly how the flow was verified for
this release (a mock provider with PKCE checking, plus the full browser round-trip).

## Limits

- One identity per provider per account; a person can link several.
- Sign-in is server-only. In local mode (no server) the email form is used.
- Apple requires a paid developer account; without it the Apple button simply does not appear.
