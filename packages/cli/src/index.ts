import { parseArgs, CliUsageError, USAGE } from './args.js';
import { runCli } from './run.js';

const argv = process.argv.slice(2);

if (argv.length === 0 || argv.includes('-h') || argv.includes('--help')) {
  console.log(USAGE);
  process.exit(0);
}

try {
  parseArgs(argv);
} catch (error) {
  if (error instanceof CliUsageError) {
    console.error(error.message);
    process.exit(2);
  }
  throw error;
}

try {
  const code = await runCli(argv);
  process.exitCode = code;
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 2;
}
