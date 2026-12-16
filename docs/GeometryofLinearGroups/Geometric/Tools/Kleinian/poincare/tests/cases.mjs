import test from 'node:test';

// Run the entire table even after a failure. Keep the individual assertion
// stacks and list every failing example in the test runner's summary.
export function cases(title, rows, check) {
    for (const [family, members] of Object.entries(Object.groupBy(rows, row => row.cat))) {
        test(`${title} — ${family} (${members.length})`, async () => {
            const failures = [];
            for (const row of members) {
                try { await check(row); }
                catch (cause) { failures.push(new Error(`${row.name}: ${cause?.message ?? cause}`, { cause })); }
            }
            if (failures.length) {
                throw new AggregateError(failures, failures.map(e => e.message).join('\n'));
            }
        });
    }
}
