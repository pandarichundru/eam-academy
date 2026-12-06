-- Match the production containment on fresh deployments. This leaves existing
-- data, row-level policies, and signed-in grants unchanged.
revoke all privileges on table
  public.eam_workspace_profiles,
  public.eam_workspace_progress
from anon;
