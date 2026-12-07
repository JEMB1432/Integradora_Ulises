import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const schema = JSON.parse(readFileSync(new URL('./001-create-catalog.json', import.meta.url), 'utf8'));
function dynamodb(args) {
  const result = spawnSync('docker', [
    'compose', 'run', '--rm', '--no-deps', '-T', 'dynamodb-cli',
    '--endpoint-url', 'http://dynamodb:8000', '--output', 'json', 'dynamodb', ...args,
  ], { cwd: root, encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr.trim());
  return result.stdout;
}

const { TableNames: tables } = JSON.parse(dynamodb(['list-tables']));
if (!tables.includes(schema.TableName)) {
  dynamodb(['create-table', '--cli-input-json', 'file:///schema/001-create-catalog.json']);
}
dynamodb(['wait', 'table-exists', '--table-name', schema.TableName]);

console.log(`DynamoDB Local · ${schema.TableName} lista`);
