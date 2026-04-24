/**
 * Core processing logic for POST /bfhl
 * Processes hierarchical node relationships and returns structured insights.
 */

const USER_ID = 'harshtibrewal_02032003';
const EMAIL_ID = 'ht0691@srmist.edu.in';
const COLLEGE_ROLL_NUMBER = 'RA2311003020711';

const VALID_EDGE_PATTERN = /^[A-Z]->[A-Z]$/;

/**
 * Main processing function.
 * @param {string[]} data - Array of node relationship strings
 * @returns {object} Structured response
 */
function processData(data) {
  const invalidEntries = [];
  const duplicateEdgesSet = new Set();
  const seenEdges = new Set();
  const validEdges = []; // unique valid edges, in order

  // ── Step 1: Validate entries & detect duplicates ──────────────────
  for (const rawEntry of data) {
    const entry = String(rawEntry).trim();

    // Check valid format: single uppercase -> single uppercase
    if (!VALID_EDGE_PATTERN.test(entry)) {
      invalidEntries.push(entry);
      continue;
    }

    // Check self-loop
    const [parent, child] = entry.split('->');
    if (parent === child) {
      invalidEntries.push(entry);
      continue;
    }

    // Check duplicate
    if (seenEdges.has(entry)) {
      duplicateEdgesSet.add(entry);
    } else {
      seenEdges.add(entry);
      validEdges.push(entry);
    }
  }

  // ── Step 2: Handle multi-parent (first parent wins) ───────────────
  const childParentMap = new Map(); // child -> assigned parent
  const finalEdges = [];

  for (const edge of validEdges) {
    const [parent, child] = edge.split('->');
    if (childParentMap.has(child)) {
      // Silently discard — child already has a parent
      continue;
    }
    childParentMap.set(child, parent);
    finalEdges.push({ parent, child });
  }

  // ── Step 3: Build adjacency lists ─────────────────────────────────
  const adjList = new Map();   // directed: parent -> [children]
  const undirAdj = new Map();  // undirected: node -> [neighbors]
  const allNodes = new Set();

  for (const { parent, child } of finalEdges) {
    allNodes.add(parent);
    allNodes.add(child);

    if (!adjList.has(parent)) adjList.set(parent, []);
    adjList.get(parent).push(child);

    if (!undirAdj.has(parent)) undirAdj.set(parent, []);
    if (!undirAdj.has(child)) undirAdj.set(child, []);
    undirAdj.get(parent).push(child);
    undirAdj.get(child).push(parent);
  }

  // ── Step 4: Find connected components (BFS on undirected graph) ───
  const visited = new Set();
  const components = [];

  for (const node of allNodes) {
    if (visited.has(node)) continue;

    const component = [];
    const queue = [node];
    visited.add(node);

    while (queue.length > 0) {
      const current = queue.shift();
      component.push(current);
      for (const neighbor of (undirAdj.get(current) || [])) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          queue.push(neighbor);
        }
      }
    }
    components.push(component);
  }

  // ── Step 5: Process each component ────────────────────────────────
  const hierarchies = [];

  for (const component of components) {
    // Root = node that never appears as a child
    const roots = component.filter(n => !childParentMap.has(n));

    if (roots.length === 0) {
      // Pure cycle: all nodes appear as children
      const root = [...component].sort()[0]; // lexicographically smallest
      hierarchies.push({ root, tree: {}, has_cycle: true });
    } else {
      const root = roots.sort()[0];
      const tree = buildTree(root, adjList);
      const depth = getDepth(tree);
      hierarchies.push({ root, tree, depth });
    }
  }

  // ── Step 6: Build summary ─────────────────────────────────────────
  const treesOnly = hierarchies.filter(h => !h.has_cycle);
  const cyclesOnly = hierarchies.filter(h => h.has_cycle);

  let largestTreeRoot = '';
  let maxDepth = 0;

  for (const t of treesOnly) {
    if (
      t.depth > maxDepth ||
      (t.depth === maxDepth && (largestTreeRoot === '' || t.root < largestTreeRoot))
    ) {
      maxDepth = t.depth;
      largestTreeRoot = t.root;
    }
  }

  return {
    user_id: USER_ID,
    email_id: EMAIL_ID,
    college_roll_number: COLLEGE_ROLL_NUMBER,
    hierarchies,
    invalid_entries: invalidEntries,
    duplicate_edges: [...duplicateEdgesSet],
    summary: {
      total_trees: treesOnly.length,
      total_cycles: cyclesOnly.length,
      largest_tree_root: largestTreeRoot,
    },
  };
}

/**
 * Recursively builds a nested tree object.
 * @param {string} node - Current node label
 * @param {Map} adjList - Directed adjacency list
 * @returns {object} Nested tree e.g. { "A": { "B": { "D": {} } } }
 */
function buildTree(node, adjList) {
  const children = adjList.get(node) || [];
  const childTrees = {};
  for (const child of children) {
    const childResult = buildTree(child, adjList);
    childTrees[child] = childResult[child];
  }
  return { [node]: childTrees };
}

/**
 * Calculates the depth of a tree (node count on longest root-to-leaf path).
 * @param {object} tree - Nested tree object
 * @returns {number}
 */
function getDepth(tree) {
  const root = Object.keys(tree)[0];
  return depthHelper(tree[root]) + 1;
}

function depthHelper(node) {
  const children = Object.keys(node);
  if (children.length === 0) return 0;
  let max = 0;
  for (const child of children) {
    max = Math.max(max, depthHelper(node[child]) + 1);
  }
  return max;
}

module.exports = { processData };
