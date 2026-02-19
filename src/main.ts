import * as core from "@actions/core";
import * as github from "@actions/github";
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
    const apiKey = core.getInput("api-key", { required: true });
    const suiteId = core.getInput("suite-id", { required: true });
    const variables = parseVariables(core.getInput("variables"));
    const apiUrl = core.getInput("api-url");

    const token = process.env.GITHUB_TOKEN;
    if (!token) {
      throw new Error(
        "GITHUB_TOKEN not available. Ensure the job has `permissions: checks: write`."
      );
    }

    const { owner, repo } = github.context.repo;
    const sha =
      github.context.payload.pull_request?.head.sha || github.context.sha;

    core.info(`Creating check run "${"Flekt"}" on ${owner}/${repo}@${sha}`);

    const octokit = github.getOctokit(token);

    const { data: checkRun } = await octokit.rest.checks.create({
      owner,
      repo,
      name: "Flekt",
      head_sha: sha,
      status: "in_progress",
      started_at: new Date().toISOString(),
      output: {
        title: "Flekt",
        summary: "Flekt tests are running...",
      },
    });

    core.info(`Check run created: ${checkRun.id}`);

    const body = {
      suiteId,
      variables,
      github: {
        owner,
        repo,
        checkRunId: checkRun.id,
        sha,
      },
    };

    core.info(`Dispatching to Flekt API: ${apiUrl}/ci/runs`);

    const response = await fetch(`${apiUrl}/ci/runs`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Api-Key": apiKey,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `Flekt API returned ${response.status}: ${text}`
      );
    }

    const result = (await response.json()) as { runId: string; status: string };

    core.info(`Flekt run queued: ${result.runId} (status: ${result.status})`);

    core.setOutput("run-id", result.runId);
    core.setOutput("check-run-id", checkRun.id.toString());

    core.info(
      "Done. Flekt will update the check run when tests complete."
    );
  } catch (error) {
    if (error instanceof Error) {
      core.setFailed(error.message);
    } else {
      core.setFailed("An unexpected error occurred");
    }
  }
}

run();
