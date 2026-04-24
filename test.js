const http = require('http');

const payload = JSON.stringify({
  data: [
    'A->B', 'A->C', 'B->D', 'C->E', 'E->F',
    'X->Y', 'Y->Z', 'Z->X',
    'P->Q', 'Q->R',
    'G->H', 'G->H', 'G->I',
    'hello', '1->2', 'A->'
  ]
});

const req = http.request({
  hostname: 'localhost',
  port: 3000,
  path: '/bfhl',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payload),
  }
}, (res) => {
  let body = '';
  res.on('data', (chunk) => body += chunk);
  res.on('end', () => {
    const json = JSON.parse(body);
    console.log(JSON.stringify(json, null, 2));

    // Verify against expected
    console.log('\n--- VERIFICATION ---');
    console.log('user_id:', json.user_id === 'harshtibrewal_02032003' ? '✓' : '✗');
    console.log('hierarchies count:', json.hierarchies.length === 4 ? '✓ (4)' : '✗ (' + json.hierarchies.length + ')');
    console.log('A depth:', json.hierarchies[0]?.depth === 4 ? '✓ (4)' : '✗');
    console.log('X cycle:', json.hierarchies[1]?.has_cycle === true ? '✓' : '✗');
    console.log('P depth:', json.hierarchies[2]?.depth === 3 ? '✓ (3)' : '✗');
    console.log('G depth:', json.hierarchies[3]?.depth === 2 ? '✓ (2)' : '✗');
    console.log('invalid_entries:', JSON.stringify(json.invalid_entries) === JSON.stringify(['hello','1->2','A->']) ? '✓' : '✗ ' + JSON.stringify(json.invalid_entries));
    console.log('duplicate_edges:', JSON.stringify(json.duplicate_edges) === JSON.stringify(['G->H']) ? '✓' : '✗ ' + JSON.stringify(json.duplicate_edges));
    console.log('total_trees:', json.summary.total_trees === 3 ? '✓ (3)' : '✗');
    console.log('total_cycles:', json.summary.total_cycles === 1 ? '✓ (1)' : '✗');
    console.log('largest_tree_root:', json.summary.largest_tree_root === 'A' ? '✓ (A)' : '✗');
  });
});

req.write(payload);
req.end();
