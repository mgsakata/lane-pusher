# Deploying

The game runs as one container behind Caddy, on the server's shared `platform`
Docker network. The leaderboard lives in the `lane-pusher_leaderboard` volume,
which survives deploys.

## First time

1. Point `artificiallysmart.com` and `*.artificiallysmart.com` at the server in DNS.
2. Clone the repository on the server and run `deploy/deploy.sh`.
3. Copy `deploy/Caddyfile` into Caddy's sites folder as `artificiallysmart.caddy`,
   then validate and reload Caddy.

`deploy/Caddyfile` routes the whole domain, not just this game. It expects these
containers on the `platform` network, and any that isn't running yet answers with
a 502 on its own addresses only:

| Address | Container |
|---|---|
| `lanepusher.artificiallysmart.com` | `lane-pusher-web:8787` |
| `learnme.artificiallysmart.com` | `learnme-web:8000` |
| `artificiallysmart.com/godzilla/`, `/biosphere/`, `/dogs/`, `/snowflakes/` | `claudetestapp-web:8000` |
| everything else on `artificiallysmart.com` | `artificiallysmart-web:80` |

`www.artificiallysmart.com` and the old `artificiallysmart.com/lanepusher/` redirect.

## Every change after that

Run `deploy/deploy.sh`. Pushing to `main` does not deploy by itself.
A change to `deploy/Caddyfile` has to be copied and reloaded as in step 3.
