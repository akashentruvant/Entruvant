import type { AuditAction } from '../data/types';

export const ACTION_LABEL: Record<AuditAction, string> = {
  signed_in: 'signed in',
  viewed_answers: 'viewed the family’s answers',
  viewed_document: 'opened a document',
  uploaded_document: 'uploaded a document',
  published_document: 'published a document',
  invited_member: 'invited a family member',
  changed_stage: 'moved the family to a new stage',
  submitted_assignment: 'submitted an Academy assignment',
  reset_password: 'reset their password',
  exported_data: 'downloaded their information',
  requested_deletion: 'asked for information to be deleted',
  shared_giving_strategy: 'shared a Giving Strategy draft',
  requested_due_diligence: 'asked for due diligence on an organisation',
  updated_due_diligence: 'updated a due diligence request',
  shared_document: 'shared a document with the family',
  unshared_document: 'stopped sharing a document with the family',
  updated_document: 'updated a document',
};
