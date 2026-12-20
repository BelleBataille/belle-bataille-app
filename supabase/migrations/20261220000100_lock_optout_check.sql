-- Only server code may check opt-outs, so nobody can probe whether a person opted out.
-- Still public on purpose: booking_check, slots_left, window_availability (counts only, no personal data)
-- and is_staff / is_admin (only report on the caller; row-level security policies need them).
revoke execute on function public.is_opted_out(text, text, text) from public, anon, authenticated;
