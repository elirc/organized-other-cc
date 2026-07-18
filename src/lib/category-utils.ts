// ============================================================================
// Category Tree Utility Functions
// Recursive tree building, traversal, and manipulation for hierarchical categories
// ============================================================================

export interface CategoryNode {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  parentId: string | null;
  sortOrder: number;
  postCount: number;
  children: CategoryNode[];
}

export interface FlatCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  parentId: string | null;
  sortOrder: number;
  postCount: number;
  depth: number;
}

/**
 * Build a nested tree structure from a flat array of categories with parentId.
 * Uses a map-based approach with .reduce() for O(n) performance.
 *
 * Algorithm:
 * 1. Create a map of all categories keyed by id, each with an empty children array.
 * 2. Iterate through all categories: if a category has a parentId, push it into
 *    that parent's children array. Otherwise, it's a root node.
 * 3. Return the array of root nodes.
 */
export function buildCategoryTree(
  flatCategories: Omit<CategoryNode, "children">[]
): CategoryNode[] {
  const nodeMap = flatCategories.reduce<Record<string, CategoryNode>>(
    (map, category) => {
      map[category.id] = { ...category, children: [] };
      return map;
    },
    {}
  );

  const roots: CategoryNode[] = [];

  flatCategories.forEach((category) => {
    const node = nodeMap[category.id];
    if (category.parentId && nodeMap[category.parentId]) {
      nodeMap[category.parentId].children.push(node);
    } else {
      roots.push(node);
    }
  });

  return sortCategoryTree(roots);
}

/**
 * Flatten a nested tree back into a flat array with a depth property for
 * indented display. Uses recursive pre-order traversal.
 *
 * Each node is visited before its children, and depth increments by 1 per level.
 */
export function flattenCategoryTree(
  tree: CategoryNode[],
  depth: number = 0
): FlatCategory[] {
  return tree.reduce<FlatCategory[]>((result, node) => {
    const { children, ...rest } = node;
    result.push({ ...rest, depth });

    if (children.length > 0) {
      result.push(...flattenCategoryTree(children, depth + 1));
    }

    return result;
  }, []);
}

/**
 * Walk up the parent chain to build a breadcrumb path from root to the
 * given category. Uses .find() in a while loop.
 *
 * Returns an array from root ancestor down to the given category.
 */
export function getCategoryPath(
  categoryId: string,
  flatCategories: Omit<CategoryNode, "children">[]
): Omit<CategoryNode, "children">[] {
  const path: Omit<CategoryNode, "children">[] = [];
  let currentId: string | null = categoryId;

  while (currentId) {
    const category = flatCategories.find((c) => c.id === currentId);
    if (!category) break;
    path.unshift(category);
    currentId = category.parentId;
  }

  return path;
}

/**
 * Get all descendant IDs of a category recursively.
 * Useful for "include subcategories" filtering on post queries.
 */
export function getCategoryDescendantIds(
  categoryId: string,
  tree: CategoryNode[]
): string[] {
  const ids: string[] = [];

  function findAndCollect(nodes: CategoryNode[]): boolean {
    for (const node of nodes) {
      if (node.id === categoryId) {
        collectAllIds(node.children, ids);
        return true;
      }
      if (findAndCollect(node.children)) {
        return true;
      }
    }
    return false;
  }

  findAndCollect(tree);
  return ids;
}

/**
 * Helper: collect all IDs from a subtree recursively.
 */
function collectAllIds(nodes: CategoryNode[], ids: string[]): void {
  for (const node of nodes) {
    ids.push(node.id);
    collectAllIds(node.children, ids);
  }
}

/**
 * Sort each level of the tree by sortOrder first, then alphabetically by name.
 * Recursively sorts all children arrays.
 */
export function sortCategoryTree(tree: CategoryNode[]): CategoryNode[] {
  return tree
    .map((node) => ({
      ...node,
      children: sortCategoryTree(node.children),
    }))
    .sort((a, b) => {
      if (a.sortOrder !== b.sortOrder) {
        return a.sortOrder - b.sortOrder;
      }
      return a.name.localeCompare(b.name);
    });
}

/**
 * Relocate a category node in the tree to a new parent.
 * Returns a new tree with the category moved.
 *
 * Steps:
 * 1. Remove the node from its current position.
 * 2. Find the new parent and add the node as a child.
 * 3. If newParentId is null, add the node to the root level.
 */
export function moveCategoryInTree(
  tree: CategoryNode[],
  categoryId: string,
  newParentId: string | null
): CategoryNode[] {
  let movedNode: CategoryNode | null = null;

  // Step 1: Remove the node from its current position
  function removeNode(nodes: CategoryNode[]): CategoryNode[] {
    return nodes
      .filter((node) => {
        if (node.id === categoryId) {
          movedNode = { ...node };
          return false;
        }
        return true;
      })
      .map((node) => ({
        ...node,
        children: removeNode(node.children),
      }));
  }

  let newTree = removeNode(tree);

  if (!movedNode) {
    return tree; // Category not found, return unchanged
  }

  // Update parentId on the moved node
  movedNode = { ...movedNode, parentId: newParentId };

  // Step 2: Insert the node at its new position
  if (newParentId === null) {
    newTree.push(movedNode);
  } else {
    function insertNode(nodes: CategoryNode[]): boolean {
      for (const node of nodes) {
        if (node.id === newParentId) {
          node.children.push(movedNode!);
          return true;
        }
        if (insertNode(node.children)) {
          return true;
        }
      }
      return false;
    }

    if (!insertNode(newTree)) {
      // New parent not found, add to root
      newTree.push(movedNode);
    }
  }

  return sortCategoryTree(newTree);
}
