#!/usr/bin/env node
import process from "node:process";
import { loadHolocron } from "./lib/holocron.mjs";
import { loadArchives, saveArchives, findFeature } from "./lib/archives.mjs";
import { checkIntegrity } from "./lib/check.mjs";
import { runVerification, grantPassing } from "./lib/verify.mjs";
import { pickNext, deriveStatus, formatStatus } from "./lib/status.mjs";

const USAGE = `usage: force <command>

  next            print the id of the next eligible feature
  verify <id>     run a feature's verification; on success, grant passing
  check           verify archive integrity (exit 1 on any violation)
  status          print derived position

Runs against the current directory, or FORCE_ROOT when set.`;

export const COMMANDS = {};

export function repoRoot() {
  return process.env.FORCE_ROOT ?? process.cwd();
}

COMMANDS.check = () => {
  const root = repoRoot();
  const config = loadHolocron(root);
  const errors = checkIntegrity(root, loadArchives(root, config.state));
  if (errors.length === 0) {
    process.stdout.write("archives ok\n");
    return 0;
  }
  process.stderr.write(errors.map((e) => `  ${e}`).join("\n") + "\n");
  process.stderr.write(
    `\n${errors.length} integrity violation(s). Status is granted by \`force verify <id>\`, never by hand.\n`,
  );
  return 1;
};

COMMANDS.verify = ([id]) => {
  if (!id) {
    process.stderr.write("usage: force verify <feature-id>\n");
    return 1;
  }
  const root = repoRoot();
  const config = loadHolocron(root);
  const archives = loadArchives(root, config.state);
  const feature = findFeature(archives, id);
  if (!feature) {
    process.stderr.write(`no feature with id ${id}\n`);
    return 1;
  }

  const result = runVerification(root, feature.verification);
  if (!result.ok) {
    feature.notes =
      `${result.command} exited ${result.exit_code}\n${result.tail}`.trim();
    saveArchives(root, archives, config.state);
    process.stderr.write(
      `${id}: verification failed (exit ${result.exit_code}); status unchanged\n${result.tail}\n`,
    );
    return 1;
  }

  grantPassing(root, feature, result);
  saveArchives(root, archives, config.state);
  process.stdout.write(`${id}: passing at ${feature.evidence.sha}\n`);
  return 0;
};

COMMANDS.next = () => {
  const root = repoRoot();
  const config = loadHolocron(root);
  const archives = loadArchives(root, config.state);
  const id = pickNext(archives.features ?? []);
  process.stdout.write(
    id ? `${id}\n` : "no eligible feature (all passing or blocked by deps)\n",
  );
  return 0;
};

COMMANDS.status = () => {
  const root = repoRoot();
  const config = loadHolocron(root);
  const archives = loadArchives(root, config.state);
  const state = deriveStatus(root, archives);
  const errors = checkIntegrity(root, archives);
  process.stdout.write(formatStatus(state, errors));
  return 0;
};

function main(argv) {
  const [name, ...rest] = argv;
  if (!name) {
    process.stderr.write(USAGE + "\n");
    return 1;
  }
  const handler = COMMANDS[name];
  if (!handler) {
    process.stderr.write(`unknown command: ${name}\n\n${USAGE}\n`);
    return 1;
  }
  try {
    return handler(rest);
  } catch (err) {
    process.stderr.write(`force ${name}: ${err.message}\n`);
    return 1;
  }
}

process.exit(main(process.argv.slice(2)));
