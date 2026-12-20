export const categories = [
  'Electronics', 'Bottles & mugs', 'Clothing', 'Accessories', 'Books & stationery', 'Other',
];

export const samplePhotos = {
  headphones: 'Electronics',
  bottle: 'Bottles & mugs',
  umbrella: 'Accessories',
  keys: 'Accessories',
  notebook: 'Books & stationery',
  cap: 'Clothing',
};

export function itemStatus(item) {
  if (item.returnedAt) return 'Returned';
  return item.claimCount ? 'Claim pending' : 'Available';
}
