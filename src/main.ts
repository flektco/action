import * as core from "@actions/core";
import * as fs from "fs";
import yaml from "js-yaml";

function parseVariables(input: string): Record<string, string> {
  const trimmed = input.trim();
  if (!trimmed) return {};

  const parsed = yaml.load(trimmed);
  if (parsed === null || parsed === undefined) return {};
  if (typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("variables must be a key-value mapping");
  }
  return parsed as Record<string, string>;
}

async function run(): Promise<void> {
  try {
    const suiteId = core.getInput("suite-id", { required: true });
    const variables = parseVariables(core.getInput("variables"));
    const apiUrl = core.getInput("api-url").replace(/\/+$/, "");

    let oidcToken: string;
    try {
      oidcToken = await core.getIDToken("https://flekt.co");
    } catch (err) {
      throw new Error(
        "Failed to obtain GitHub OIDC token. " +
          "Ensure the calling workflow grants `permissions: id-token: write`. " +
          `Underlying error: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const prNumber = readPullRequestNumber();

    core.info(`Dispatching Flekt run to ${apiUrl}/ci/runs (suite=${suiteId})`);

    const response = await fetch(`${apiUrl}/ci/runs`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${oidcToken}`,
      },
      body: JSON.stringify({ suiteId, variables, prNumber }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Flekt API returned ${response.status}: ${text}`);
    }

    const result = (await response.json()) as {
      runId: string;
      checkRunId: number;
      detailsUrl: string;
    };

    core.setOutput("run-id", result.runId);
    core.info(
      `Flekt run ${result.runId} queued. Watch the "Flekt" check on this commit, ` +
        `or open ${result.detailsUrl} for full results.`,
    );
  } catch (error) {
    if (error instanceof Error) {
      core.setFailed(error.message);
    } else {
      core.setFailed("An unexpected error occurred");
    }
  }
}

function readPullRequestNumber(): number | null {
  const eventName = process.env.GITHUB_EVENT_NAME;
  if (eventName !== "pull_request" && eventName !== "pull_request_target") {
    return null;
  }
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (!eventPath) return null;
  try {
    const payload = JSON.parse(fs.readFileSync(eventPath, "utf8")) as {
      pull_request?: { number?: number };
    };
    return payload.pull_request?.number ?? null;
  } catch {
    return null;
  }
}

run();
