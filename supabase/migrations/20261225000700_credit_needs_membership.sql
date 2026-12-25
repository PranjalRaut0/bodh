-- Someone who has left keeps the credit already recorded but can no longer rewrite it.
drop policy "leads set flags, members describe their own work" on public.contribution_members;
create policy "leads set flags, members describe their own work" on public.contribution_members
  for update to authenticated
  using (private.can_manage(contribution_id, (select auth.uid()))
         or (member_id = (select auth.uid())
             and private.can_read(contribution_id, (select auth.uid()))
             and private.is_collaborator(contribution_id, (select auth.uid()))))
  with check (true);
