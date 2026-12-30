import { Config } from './config';
import { clientTasks } from './tasks/clientTasks';
import { schemaTask } from './tasks/schemaTask';
import { TaskContext } from './tasks/task';

export async function generate(config: Config): Promise<void> {
  if (!config.output) {
    throw new Error('`output` must be defined in the config');
  }

  // The first task loads the schema; a failure there stops before the output directory is touched.
  const ctx = {} as TaskContext;
  for (const { title, task } of [schemaTask(config), ...clientTasks(config)]) {
    if (config.verbose) console.log(title);
    await task(ctx);
  }
}
