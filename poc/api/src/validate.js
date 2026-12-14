import { loadData, validateData } from './data.js';
import { DEFAULT_CONFIG } from './questions.js';

const { errors, warnings } = validateData(loadData(), DEFAULT_CONFIG);
const unverified = warnings.filter((w) => w.startsWith('não conferido')).length;
const other = warnings.filter((w) => !w.startsWith('não conferido') && !w.startsWith('sem data'));

for (const w of other) console.warn(`aviso: ${w}`);
if (unverified) console.warn(`aviso: ${unverified} estatísticas ainda não conferidas na fonte`);
for (const e of errors) console.error(`erro: ${e}`);

if (errors.length) {
  console.error(`\n${errors.length} erro(s). Dados rejeitados.`);
  process.exit(1);
}
console.log('Dados válidos.');
