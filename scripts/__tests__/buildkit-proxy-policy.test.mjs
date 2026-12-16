import { readFileSync } from "node:fs";
import path from "node:path";
import { load } from "js-yaml";

const root = process.cwd();

const workflows = [
  {
    file: ".github/workflows/ci.yml",
    job: "docker-build",
    allowTags: true,
    events: ["push", "workflow_dispatch"],
  },
  {
    file: ".github/workflows/vulnerability-scan.yml",
    job: "image-scan",
    allowTags: false,
    events: ["push", "workflow_dispatch", "schedule"],
  },
];

describe("trusted-main BuildKit proxy policy", () => {
  it.each(workflows)(
    "keeps hosted BuildKit off the private LAN proxy in $file",
    ({ file, job: jobName }) => {
      const workflow = load(readFileSync(path.join(root, file), "utf8"));
      const job = workflow.jobs[jobName];
      const proxyGate = job.env.BUILDKIT_EGRESS_PROXY;
      const setup = job.steps.find((step) => step.uses?.includes("setup-buildx-action"));
      const build = job.steps.find((step) => step.uses?.includes("docker-build-push-action"));

      expect(proxyGate).toBe("");
      expect(job["runs-on"]).toBe("ubuntu-24.04");
      expect(setup.with["driver-opts"]).toContain(
        "env.HTTP_PROXY=${{ env.BUILDKIT_EGRESS_PROXY }}"
      );
      expect(setup.with["driver-opts"]).toContain(
        "env.https_proxy=${{ env.BUILDKIT_EGRESS_PROXY }}"
      );
      expect(
        setup.with["driver-opts"]
          .split("\n")
          .filter(Boolean)
          .every((option) => !option.includes(","))
      ).toBe(true);
      expect(build.with["build-args"]).toContain("HTTP_PROXY=${{ env.BUILDKIT_EGRESS_PROXY }}");
      expect(build.with["build-args"]).toContain("https_proxy=${{ env.BUILDKIT_EGRESS_PROXY }}");
      expect(build.with["build-args"]).toContain("NO_PROXY=localhost,127.0.0.1");
      expect(build.with["build-args"]).toContain("no_proxy=localhost,127.0.0.1");
    }
  );
});

it("uses one immutable BuildKit image and a public mirror for CI, scanning and releases", () => {
  const images = new Set();
  for (const file of ["ci", "vulnerability-scan", "fork-image"]) {
    const workflow = load(
      readFileSync(path.join(root, ".github/workflows", file + ".yml"), "utf8")
    );
    const setups = Object.values(workflow.jobs)
      .flatMap((job) => job.steps ?? [])
      .filter((step) => step.uses?.includes("setup-buildx-action"));
    expect(setups.length).toBeGreaterThan(0);
    for (const setup of setups) {
      const image = setup.with["driver-opts"].split("\n").find((line) => line.startsWith("image="));
      expect(image).toMatch(/^image=mirror\.gcr\.io\/moby\/buildkit@sha256:[a-f0-9]{64}$/);
      images.add(image);
      expect(setup.with["buildkitd-config-inline"]).toContain('mirrors = ["mirror.gcr.io"]');
    }
  }
  expect(images.size).toBe(1);
});
