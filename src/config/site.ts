export const site = {
  name: 'Haturi Studio',
  line: 'Designed and made in Dhaka',
  city: 'Dhaka',
  instagram: 'haturistudio',
  messenger: 'haturistudio',
  // The Google Apps Script web app that writes campaign orders to the sheet (see orders/SETUP.md).
  // PLACEHOLDER: paste the URL ending in /exec between the quotes.
  orderEndpoint: '',
} as const;

export const igDm = (handle: string = site.instagram) => `https://ig.me/m/${handle}`;
export const fbDm = (page: string = site.messenger) => `https://m.me/${page}`;
export const igProfile = (handle: string = site.instagram) => `https://www.instagram.com/${handle}/`;
