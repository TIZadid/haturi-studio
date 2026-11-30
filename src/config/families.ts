import type { Family } from '../lib/families';

// Every kind of piece, in the order the home page lists them. Add a product folder with
// `family: <id>` to put it under one; a family with no products shows as "in the workshop".
export const FAMILIES: Family[] = [
  { id: 'medal-hanger', name: 'Medal Hanger', audience: 'For runners', line: 'Medals on one wall, in the order you ran them.' },
  { id: 'grid-shelf', name: 'Grid Shelf', audience: 'For collectors', line: 'Sixteen cups, each one in view.' },
  { id: 'helmet-hanger', name: 'Helmet Hanger', audience: 'For riders', line: 'A place by the door for the helmet.' },
  { id: 'lamp', name: 'Lamp', audience: 'For quiet evenings', line: 'A small light for the end of the day.' },
];
