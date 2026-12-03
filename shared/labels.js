// Fixed lists used by both the server (validation) and the React pages (dropdowns, labels).

export const ROLES = { DONOR: 'Donor', STAFF: 'NGO Staff', VOLUNTEER: 'Volunteer', ADMIN: 'Administrator' };

export const CATEGORIES = {
  EDUCATION: 'Education',
  HEALTH: 'Health',
  FOOD: 'Food and Nutrition',
  RELIEF: 'Disaster Relief',
  WATER: 'Water and Sanitation',
};

export const CAMPAIGN_STATUSES = { DRAFT: 'Draft', OPEN: 'Open', CLOSED: 'Closed' };

export const DONATION_STATUSES = { PENDING: 'Pending', SUCCESS: 'Successful', FAILED: 'Failed' };

export const METHODS = { UPI: 'UPI', CARD: 'Debit / Credit card', NETBANKING: 'Net banking' };

export const PLEDGE_STATUSES = { PLEDGED: 'Pledged', SCHEDULED: 'Pickup scheduled', COLLECTED: 'Collected', CANCELLED: 'Cancelled' };

export const ITEMS = { CLOTHES: 'Clothes', FOOD: 'Dry food', BOOKS: 'Books and stationery', BLANKETS: 'Blankets', OTHER: 'Other' };

export const BENEFICIARY_TYPES = { CHILD: 'Child', FAMILY: 'Family', ELDERLY: 'Elderly person', SCHOOL: 'School / Institution' };

export const MIN_DONATION = 10;
export const MAX_DONATION = 500000;
