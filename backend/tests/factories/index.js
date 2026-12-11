/**
 * Test data factories — fake values only. Never seed into real environments.
 * Phone numbers use reserved test range 9000000000–9000009999.
 */
export { createCompanyFactory } from './companyFactory.js';
export { createUserFactory, ROLE_PRESETS } from './userFactory.js';
export { createTeamFactory } from './teamFactory.js';
export { createLeadFactory } from './leadFactory.js';
export { createFollowUpFactory } from './followUpFactory.js';
export { createCallFactory } from './callFactory.js';
export { createTemplateFactory } from './templateFactory.js';
export { nextTestPhone, TEST_PHONE_PREFIX } from './phone.js';
