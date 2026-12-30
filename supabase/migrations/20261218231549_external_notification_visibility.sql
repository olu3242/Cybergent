-- Staff inspect the tenant delivery ledger. External recipients see their own
-- bound notices and explicitly role-wide notices in the same workspace.
alter policy notif_select on public.notifications using (
  app.is_staff(workspace_id) or (
    recipient_role = 'external_contact'
    and app.has_role(workspace_id, '{external_contact}')
    and (recipient_user = auth.uid() or (recipient_user is null and recipient_contact is null))
  )
);
