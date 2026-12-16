import { readFileSync } from "node:fs";
import path from "node:path";
import { load } from "js-yaml";

const workflow = load(
  readFileSync(path.join(process.cwd(), ".github/workflows/trivy-filesystem.yml"), "utf8")
);

describe("Trivy workflow action policy", () => {
  it("uses the repository-allowlisted setup-trivy commit", () => {
    const job = workflow.jobs.trivy;
    const setup = job.steps.find((step) => step.name === "Install the latest Trivy release");

    expect(job["runs-on"]).toBe("ubuntu-24.04");
    expect(setup.uses).toBe("aquasecurity/setup-trivy@81e514348e19b6112ce2a7e3ecbafe19c1e1f567");
    expect(setup.with.version).toBe("v0.77.0");
    expect(setup.with.token).toBe("${{ github.token }}");
  });
});

it("uses the Trivy composite with the same hardened installer for image scans", () => {
  for (const file of ["vulnerability-scan.yml", "fork-image.yml"]) {
    const source = readFileSync(path.join(process.cwd(), ".github/workflows", file), "utf8");
    const pins = [...source.matchAll(/uses: aquasecurity\/trivy-action@(\S+)/g)];
    expect(pins.length).toBeGreaterThan(0);
    for (const pin of pins) expect(pin[1]).toBe("475ab18123c21804f6ef7a5d0f5c80d7f136cc78");
  }
});
