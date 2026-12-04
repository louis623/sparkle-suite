alter table public.rep_card_qr_profiles
  add column social_platforms text[]
    check (cardinality(social_platforms) <= 3 and array_position(social_platforms, null) is null
      and social_platforms <@ array['tiktok','instagram','facebook','whatnot','youtube']::text[]),
  add column facebook_vip_label text check (char_length(facebook_vip_label) <= 32),
  add column front_message text
    check (front_message in ('none','thank_you','merry_christmas','happy_holidays','valentines','vip','custom')),
  add column front_message_custom text
    check (char_length(front_message_custom) <= 18 and front_message_custom !~ '[[:cntrl:]]');
