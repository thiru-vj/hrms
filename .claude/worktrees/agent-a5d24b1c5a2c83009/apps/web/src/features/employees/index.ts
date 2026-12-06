/** Public surface of the employees feature (B13 directory, B14 create / edit / detail). */
export { EmployeesListPage } from './components/EmployeesListPage';
export { EmployeeDetailPage } from './components/EmployeeDetailPage';
export { NewEmployeePage } from './components/NewEmployeePage';
export { EditEmployeePage } from './components/EditEmployeePage';
export { DetailCard, DetailItem, formatAddress } from './components/EmployeeDetailPage';
export { EmployeeIdentity, EmploymentStatusBadge } from './components/EmployeeIdentity';
export {
  AddressFields,
  EmergencyContactFields,
  FormSection,
  TextField,
} from './components/FormFields';
export { FormRootError } from './components/FormRootError';
export {
  BLANK_ADDRESS,
  BLANK_EMERGENCY_CONTACT,
  addressToForm,
  emergencyContactToForm,
  normalizeOptionalGroups,
  type AddressFormValues,
  type EmergencyContactFormValues,
} from './lib/contact-form';
export { EMPLOYMENT_TYPE_LABEL, GENDER_LABEL } from './lib/labels';
