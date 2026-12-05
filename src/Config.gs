/**
 * Central configuration: tab names, column headers, enums and seed values.
 * Edit the dropdown values in the "Lists" tab of the spreadsheet, not here —
 * DEFAULT_LISTS is only used the first time setup() creates that tab.
 */

var APP_NAME = 'WellnessVibe WorkTracker';
var APP_TZ = 'Asia/Kolkata';

var SHEETS = {
  LOGS: 'Logs',
  USERS: 'Users',
  LISTS: 'Lists',
  SETTINGS: 'Settings',
};

var LOG_HEADERS = [
  'ID', 'CreatedAt', 'UpdatedAt', 'Email', 'Name',
  'Date', 'Day', 'Activity', 'WithWhom', 'Department', 'Category', 'Status',
  'StartTime', 'EndTime', 'DurationMin', 'IsAdditional', 'WorkMode', 'Value',
  'SmartOfficeEntry', 'Notes', 'TimeNote', 'Source', 'Deleted', 'ImportKey',
];

var USER_HEADERS = ['Email', 'Name', 'Role', 'Active', 'Password'];

var ROLES = { ADMIN: 'Admin', HR: 'HR', PC: 'PC', EA: 'EA', STAFF: 'Staff' };

var SEED_USERS = [
  { email: 'tech@wellnessvibe.com', name: 'Kalpesh', role: ROLES.ADMIN, active: 'Yes', password: 'kalpesh' },
  { email: 'wellnessvibeit@gmail.com', name: 'Ninad', role: ROLES.ADMIN, active: 'Yes', password: 'ninad' },
  { email: 'neha@wellnessvibe.com', name: 'Neha', role: ROLES.HR, active: 'Yes', password: 'neha' },
  { email: 'pc@wellnessvibe.com', name: 'Pooja', role: ROLES.PC, active: 'Yes', password: 'pooja' },
  { email: 'ea@wellnessvibe.com', name: 'Manali', role: ROLES.EA, active: 'Yes', password: 'manali' },
  { email: 'tanvi@wellnessvibe.com', name: 'Tanvi', role: ROLES.STAFF, active: 'Yes', password: 'tanvi' },
  { email: 'tejal@wellnessvibe.com', name: 'Tejal', role: ROLES.STAFF, active: 'Yes', password: 'tejal' },
];

var SOURCES = { WEB: 'WebApp', IMPORT: 'Import' };

var SMART_OFFICE_VALUES = ['Pending', 'Done'];

/** HV/LV/NV = High value / Low value / No value (column M of the old Excel sheet). */
var VALUE_OPTIONS = [
  { value: 'HV', label: 'HV - High value' },
  { value: 'LV', label: 'LV - Low value' },
  { value: 'NV', label: 'NV - No value' },
];

var LIMITS = {
  ACTIVITY: 1000,
  SHORT_TEXT: 300,
  LIST_VALUE: 120,
  NOTES: 2000,
  MAX_DURATION_MIN: 16 * 60,
  MAX_ROWS_RETURNED: 2000,
};

var LIST_KEYS = ['Departments', 'Categories', 'Statuses', 'WorkModes'];

var DEFAULT_LISTS = {
  Departments: [
    'CST', 'Voice Scan', 'Webinar', 'BM', 'BM - ML', 'Nurturing', 'CLC', 'F-24',
    'Social Media', 'Sales', 'Accounts', 'Automation', 'HR', 'Refund', 'Delivery', 'Other',
  ],
  // Core tasks from the "MIS" tab of the original Excel log.
  Categories: [
    'Voice Scan - Report Reading',
    'Voice Scan - Follow-up / Booking',
    'Voice Scan - 6-Month Journey',
    'CLC / Mentoring - Hosting',
    'CLC / Mentoring - Prep',
    'Webinar - Hosting',
    'Webinar - Prep / Flow Meeting',
    'DGM - Hosting',
    'Navel Activation Program',
    'Nurturing Session',
    'Review Meeting',
    'Mission Lehar - School Visit',
    'Mission Lehar - Weekly Meeting',
    'BM / ML Follow-ups',
    'F-24 Coordination',
    'CST Guidance / Training / Audit',
    'Tech & Customer Support',
    'Calendar / Calendly Setup',
    'Interviews',
    'Research Paper (Aimlay)',
    'Kirtan Practice',
    'Task Sheet / Misc',
    'Other',
  ],
  Statuses: ['Done', 'WIP', 'Follow up'],
  WorkModes: ['Office', 'Home', 'Field', 'Online'],
};

var SETTINGS_DEFAULTS = [
  ['LegacySheetId', '', 'ID of the old Excel file after opening it as a Google Sheet (the long part of its URL).'],
  ['LegacyOwnerEmail', '', 'Email of the employee the old Excel log belongs to (e.g. Tejal).'],
  ['LegacyYear', '2026', 'Year used when an old row has a day and month but no year.'],
];
