alter table public.rep_postcard_profiles
  add column front_message text
    check (front_message in ('none','thank_you','merry_christmas','happy_holidays','valentines','vip','custom')),
  add column front_message_custom text
    check (char_length(front_message_custom) <= 18 and front_message_custom !~ '[[:cntrl:]]');

update public.rep_postcard_profiles
set front_message = 'thank_you'
where thank_you_front is true;
