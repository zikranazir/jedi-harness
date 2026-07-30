#!/usr/bin/env node
import process from "node:process";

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
