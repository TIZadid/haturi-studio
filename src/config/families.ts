import type { Family } from '../lib/families';

// Every kind of piece, in the order the home page lists them. Add a product folder with
// `family: <id>` to put it under one; a family with no products shows as "in the workshop".
export const FAMILIES: Family[] = [
  { id: 'medal-hanger', name: 'Medal Hanger', audience: 'For runners', line: 'Sixteen medals and more. One wall. Nothing left in a drawer.' },
  { id: 'grid-shelf', name: 'Grid Shelf', audience: 'For collectors', line: 'Sixteen cups, each one in view.' },
];
