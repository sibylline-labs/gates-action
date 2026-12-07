#!/usr/bin/env node
import { runCli } from "../src/cli/main";

const code = await runCli(process.argv.slice(2));
process.exitCode = code;
