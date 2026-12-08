-- Creating a family from the advisor console failed with "You do not have access to this":
-- the insert was allowed, but reading the new row back (insert ... returning) was refused,
-- because is_advisor_of() looks the family up and cannot yet see a row the same statement inserted.
-- This rule checks the row's own advisor column instead. Same people, same two-step requirement.
create policy families_read_own on families for select using (advisor_id = auth.uid() and my_role() = 'advisor');
