-- Enquiries sent from the public website's contact form (/website/contact/).
-- Only the website-enquiry Edge Function writes here, with the service role.
-- RLS is on and there are no anon or authenticated policies, so the table is closed to the browser.
create table if not exists public.website_enquiries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 120),
  phone text check (char_length(phone) <= 40),
  email text check (char_length(email) <= 160),
  company text check (char_length(company) <= 160),
  message text check (char_length(message) <= 4000),
  page text check (char_length(page) <= 300),
  ip_hash text
);

create index if not exists website_enquiries_ip_recent on public.website_enquiries (ip_hash, created_at desc);
create index if not exists website_enquiries_created on public.website_enquiries (created_at desc);

alter table public.website_enquiries enable row level security;
revoke all on public.website_enquiries from anon, authenticated;

comment on table public.website_enquiries is 'Contact-form enquiries from the public website. Written by the website-enquiry Edge Function (service role); no browser access.';
