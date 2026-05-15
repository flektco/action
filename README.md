# `flektco/action`

Run [Flekt](https://flekt.co) AI QA regression tests from a GitHub Actions
workflow. Flekt posts results back as a GitHub Check Run on the commit — no
GitHub Actions minutes are billed for the actual test run.

> Pre-1.0. Pin to `flektco/action@v0` for the latest 0.x release, or to a
> specific tag like `flektco/action@v0.1.0` for stability.

## Quick start

1. Install the **Flekt CI** GitHub App at
   [github.com/apps/flekt-ci](https://github.com/apps/flekt-ci) and connect
   it to your Flekt organization at
   <https://app.flekt.co/settings/integrations/github>.
2. Add the action to your workflow:

```yaml
name: Flekt
on:
  pull_request:
    branches: [main]

jobs:
  flekt:
    runs-on: ubuntu-latest
    permissions:
      id-token: write
    steps:
      - uses: flektco/action@v0
        with:
          suite-id: ${{ vars.FLEKT_SUITE_ID }}
          variables: |
            artifact: ${{ needs.build.outputs.artifact_url }}
            version: ${{ github.sha }}
```

The job will exit in seconds. Flekt will then create a `Flekt` check on the
commit and update it as the run progresses.

## Inputs

| Name | Required | Default | Description |
| --- | --- | --- | --- |
| `suite-id` | yes | | Flekt suite (or test) ID to run. Find it in the Flekt UI. |
| `variables` | no | `""` | YAML key-value pairs passed to the suite's Environment Template. |
| `api-url` | no | `https://api.flekt.co` | Override only for self-hosted / dev installs. |

## Outputs

| Name | Description |
| --- | --- |
| `run-id` | The Flekt run ID. Useful for linking to the full run page or chaining steps. |

## Why GitHub OIDC?

The action authenticates to Flekt with a short-lived OIDC token requested
from GitHub at runtime. The `repository` claim on that token tells Flekt
which connected installation owns the call, so **no API key is needed**.
Forks and untrusted branches cannot mint a token for a repo they don't
belong to.

## License

MIT
